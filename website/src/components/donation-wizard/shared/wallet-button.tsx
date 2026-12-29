'use client';

import { createStripeEmbeddedCheckoutAction } from '@/modules/stripe-payments/stripe-payment.actions';
import { cn } from '@socialincome/design-system/cn';
import { CheckoutElementsProvider, ExpressCheckoutElement, useCheckoutElements } from '@stripe/react-stripe-js/checkout';
import type { Stripe, StripeCheckoutExpressCheckoutElementOptions } from '@stripe/stripe-js';
import { loadStripe } from '@stripe/stripe-js/pure';
import { useEffect, useState, type ReactNode } from 'react';
import {
	buildStripeCheckoutReturnPath,
	clearStoredStripeCheckoutContext,
	storeStripeCheckoutContext,
} from '../steps/step-stripe-checkout/stripe-checkout-return';
import type { DonationAmountContext } from '../utils/donation-amount';
import { getWalletPaymentMethod, type WalletPaymentMethod } from '../wizard/donation-analytics';

// One button only: Apple Pay when the device has it, otherwise Google Pay. Every placement shares these options, so
// the donation bar and the donation form always show the same official button; only its height follows the placement.
const expressCheckoutOptions: Omit<StripeCheckoutExpressCheckoutElementOptions, 'buttonHeight'> = {
	buttonTheme: { applePay: 'black', googlePay: 'black' },
	buttonType: { applePay: 'plain', googlePay: 'plain' },
	layout: { maxColumns: 1, maxRows: 1, overflow: 'auto' },
	paymentMethodOrder: ['apple_pay', 'google_pay'],
	paymentMethods: {
		applePay: 'auto',
		googlePay: 'auto',
		link: 'never',
		paypal: 'never',
		amazonPay: 'never',
		klarna: 'never',
	},
};

// Stripe's button always fills the width of its slot. In the form it is as wide and as tall as the gradient button.
const sizes = {
	bar: { slotClass: 'h-10 w-full sm:w-44', options: { ...expressCheckoutOptions, buttonHeight: 40 } },
	// `flow-root`: Stripe's element has a negative margin for its focus ring, which would otherwise pull the slot up.
	form: { slotClass: 'flow-root h-11 w-full', options: { ...expressCheckoutOptions, buttonHeight: 44 } },
} satisfies Record<string, { slotClass: string; options: StripeCheckoutExpressCheckoutElementOptions }>;

const stripeInstances = new Map<string, Promise<Stripe | null>>();

// One Stripe.js instance per page: each one adds its own hidden iframes, and the form needs a session per amount.
const getStripe = (publishableKey: string) => {
	const loaded = stripeInstances.get(publishableKey);
	if (loaded) {
		return loaded;
	}

	// With test keys (previews), Stripe.js otherwise floats its developer assistant over the page.
	const stripe = loadStripe(publishableKey, { developerTools: { assistant: { enabled: false } } });
	stripeInstances.set(publishableKey, stripe);
	// A failed download is tried again with the next session.
	stripe.catch(() => stripeInstances.delete(publishableKey));

	return stripe;
};

/** What is known about Apple Pay and Google Pay for one donation. */
export type WalletStatus =
	| { available: true; paymentMethod: WalletPaymentMethod }
	// `unsupported`: Stripe found no wallet on this device. `failed`: no checkout session could be created.
	// `retrying`: a payment failed and a new session is on its way.
	| { available: false; reason: 'unsupported' | 'failed' | 'retrying' };

type Session = {
	clientSecret: string;
	sessionId: string;
	stripe: Promise<Stripe | null>;
};

type Props = {
	donation: DonationAmountContext;
	currency: string;
	size: keyof typeof sizes;
	// Where the button sits, for the `source` metadata of the checkout session. The donation bar when left out.
	source?: 'donation-form-wallet';
	// Whether Stripe reported Apple Pay or Google Pay for this donation
	hasWallet: boolean;
	// Called once Stripe has checked for a wallet, and again if a payment fails
	onWalletChange: (status: WalletStatus) => void;
	// Shown until Stripe reports a wallet, and instead of the wallet button when there is none
	fallback?: ReactNode;
	onConfirm: (paymentMethod: string) => void;
	onPaid: (sessionId: string, paymentMethod: string) => void;
};

export const WalletButton = ({
	donation,
	currency,
	size,
	source,
	hasWallet,
	onWalletChange,
	fallback,
	onConfirm,
	onPaid,
}: Props) => {
	const [session, setSession] = useState<Session | null>(null);

	// Starts on mount, while the button is still hidden, so it appears ready and the payment sheet opens on the tap.
	useEffect(() => {
		if (session) {
			return;
		}

		let cancelled = false;
		void createStripeEmbeddedCheckoutAction({
			wizardContext: donation,
			currency,
			returnPath: buildStripeCheckoutReturnPath(),
			uiMode: 'elements',
			source,
		}).then((result) => {
			if (cancelled) {
				return;
			}
			if (!result.success) {
				onWalletChange({ available: false, reason: 'failed' });

				return;
			}
			setSession({
				clientSecret: result.data.clientSecret,
				sessionId: result.data.sessionId,
				stripe: getStripe(result.data.publishableKey),
			});
		});

		return () => {
			cancelled = true;
		};
	}, [session, donation, currency, source, onWalletChange]);

	return (
		<div className={cn('relative', sizes[size].slotClass)}>
			{session ? (
				<CheckoutElementsProvider
					stripe={session.stripe}
					options={{
						clientSecret: session.clientSecret,
						elementsOptions: { appearance: { variables: { borderRadius: '9999px' } } },
					}}
				>
					<ExpressCheckout
						options={sizes[size].options}
						sessionId={session.sessionId}
						donation={donation}
						onWalletChange={onWalletChange}
						onConfirm={onConfirm}
						onPaid={onPaid}
						onFailed={() => {
							// A failed session, e.g. an expired one, cannot be retried, so a new one is created.
							setSession(null);
							onWalletChange({ available: false, reason: 'retrying' });
						}}
					/>
				</CheckoutElementsProvider>
			) : null}
			{hasWallet || !fallback ? null : <div className="absolute inset-0">{fallback}</div>}
		</div>
	);
};

type ExpressCheckoutProps = {
	options: StripeCheckoutExpressCheckoutElementOptions;
	sessionId: string;
	donation: DonationAmountContext;
	onWalletChange: (status: WalletStatus) => void;
	onConfirm: (paymentMethod: string) => void;
	onPaid: (sessionId: string, paymentMethod: string) => void;
	onFailed: () => void;
};

const ExpressCheckout = ({
	options,
	sessionId,
	donation,
	onWalletChange,
	onConfirm,
	onPaid,
	onFailed,
}: ExpressCheckoutProps) => {
	const checkoutResult = useCheckoutElements();

	return (
		<ExpressCheckoutElement
			options={options}
			onReady={(event) => {
				const paymentMethod = getWalletPaymentMethod(event.availablePaymentMethods);
				onWalletChange(paymentMethod ? { available: true, paymentMethod } : { available: false, reason: 'unsupported' });
			}}
			onConfirm={(event) => {
				if (checkoutResult.type !== 'success') {
					event.paymentFailed();

					return;
				}

				onConfirm(event.expressPaymentType);
				// If the bank asks for authentication, Stripe redirects and the provider continues from the return URL.
				storeStripeCheckoutContext(sessionId, donation);
				void checkoutResult.checkout
					.confirm({ expressCheckoutConfirmEvent: event, redirect: 'if_required' })
					.then((result) => {
						clearStoredStripeCheckoutContext(sessionId);
						if (result.type === 'success') {
							onPaid(sessionId, event.expressPaymentType);
						} else {
							console.warn('Wallet payment failed', { code: result.error.code });
							onFailed();
						}
					})
					.catch((error: unknown) => {
						console.error('Wallet payment could not be confirmed', { error });
						clearStoredStripeCheckoutContext(sessionId);
						event.paymentFailed();
						onFailed();
					});
			}}
		/>
	);
};
