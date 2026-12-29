'use client';

import { trackEvent } from '@/lib/analytics/analytics';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useDonationModal } from './hooks/use-donation-modal';
import { WalletButton, type WalletStatus } from './shared/wallet-button';
import { getDonationDisplayAmount, type DonationAmountContext } from './utils/donation-amount';
import { getDonationBarEventProperties } from './wizard/donation-analytics';

// The donor is still typing: a checkout session per keystroke would be wasted.
const AMOUNT_DEBOUNCE_MS = 600;

// Counts one impression per page, not one per form on it or per changed amount.
let shownOnPath: string | null = null;

// Crawlers and link previews render pages without ever touching them, and each would cost a checkout session.
let hasVisitorInteracted = false;

const subscribeToFirstInteraction = (listener: () => void) => {
	const controller = new AbortController();
	const onInteraction = () => {
		hasVisitorInteracted = true;
		controller.abort();
		listener();
	};
	for (const type of ['pointerdown', 'pointermove', 'keydown', 'scroll']) {
		window.addEventListener(type, onInteraction, { capture: true, passive: true, signal: controller.signal });
	}

	return () => controller.abort();
};

const getEventProperties = (donation: DonationAmountContext, paymentMethod: string) =>
	getDonationBarEventProperties(getDonationDisplayAmount(donation), donation.currency, donation.cadence, paymentMethod);

type Props = {
	// What the button charges, or `null` while the form is invalid
	donation: DonationAmountContext | null;
	// Off until the form has been on screen, so visitors who never see it cause no checkout session
	active: boolean;
	// On screen right now, so an impression is only counted for a button the visitor can see
	visible: boolean;
	onBeforeOpen?: () => void;
};

/**
 * Apple Pay or Google Pay for the monthly amount of a donation form. Renders nothing until Stripe reports a wallet,
 * and never on devices without one.
 */
export const DonationFormWallet = ({ donation, active, visible, onBeforeOpen }: Props) => {
	const t = useTranslations('donation-wizard');
	const { openWizardAfterPayment } = useDonationModal();
	// The donation the checkout session is for. It trails `donation` while the donor changes the amount.
	const [settled, setSettled] = useState<{ key: string; donation: DonationAmountContext } | null>(null);
	const [wallet, setWallet] = useState<{ key: string; status: WalletStatus } | null>(null);
	// Whether the device has a wallet at all, which no amount changes: `null` until Stripe has answered once.
	const [deviceHasWallet, setDeviceHasWallet] = useState<boolean | null>(null);
	// A paid checkout session cannot be used again, so the button gets a new one.
	const [paidCount, setPaidCount] = useState(0);
	// Compared as text: the form builds a new object on every change, also when the donation is the same again.
	const donationKey = donation ? JSON.stringify(donation) : null;
	const settledKey = settled?.key ?? null;
	const hasInteracted = useSyncExternalStore(
		subscribeToFirstInteraction,
		() => hasVisitorInteracted,
		() => false,
	);

	useEffect(() => {
		if (!active || !hasInteracted || deviceHasWallet === false) {
			return;
		}

		const timeout = window.setTimeout(
			() =>
				setSettled((current) => {
					if (!donation || !donationKey) {
						return null;
					}

					// An amount changed and changed back is the same donation, so its checkout session stays.
					return current?.key === donationKey ? current : { key: donationKey, donation };
				}),
			AMOUNT_DEBOUNCE_MS,
		);

		return () => window.clearTimeout(timeout);
	}, [active, hasInteracted, donation, donationKey, deviceHasWallet]);

	const handleWalletChange = useCallback(
		(status: WalletStatus) => {
			if (!settledKey) {
				return;
			}
			setWallet({ key: settledKey, status });
			if (status.available) {
				setDeviceHasWallet(true);
			} else if (status.reason === 'unsupported') {
				setDeviceHasWallet(false);
			}
		},
		[settledKey],
	);

	const status = wallet !== null && wallet.key === settledKey ? wallet.status : null;
	// Only while the session matches what the form shows, so a tap never charges an amount the donor has just changed.
	const paymentMethod = settled !== null && settled.key === donationKey && status?.available ? status.paymentMethod : null;

	useEffect(() => {
		if (visible && settled && paymentMethod && shownOnPath !== window.location.pathname) {
			shownOnPath = window.location.pathname;
			trackEvent('donation_form_wallet_shown', getEventProperties(settled.donation, paymentMethod));
		}
	}, [visible, settled, paymentMethod]);

	if (!settled || deviceHasWallet === false) {
		return null;
	}

	// Once the device is known to have a wallet, its place stays while a new session loads, so the card keeps its height.
	const keepsPlace =
		deviceHasWallet === true && donation !== null && (status === null || status.available || status.reason === 'retrying');

	return (
		<div className={keepsPlace ? 'mt-3' : 'h-0 overflow-hidden'}>
			<div className={paymentMethod ? undefined : 'pointer-events-none opacity-0'} inert={!paymentMethod}>
				<WalletButton
					key={`${paidCount}:${settled.key}`}
					donation={settled.donation}
					currency={settled.donation.currency}
					size="form"
					source="donation-form-wallet"
					hasWallet={status?.available === true}
					onWalletChange={handleWalletChange}
					onConfirm={(confirmedPaymentMethod) =>
						trackEvent('donation_form_wallet_click', getEventProperties(settled.donation, confirmedPaymentMethod))
					}
					onPaid={(sessionId, paidPaymentMethod) => {
						trackEvent('donation_form_donation_complete', getEventProperties(settled.donation, paidPaymentMethod));
						setPaidCount((count) => count + 1);
						onBeforeOpen?.();
						openWizardAfterPayment(settled.donation, sessionId, paidPaymentMethod);
					}}
				/>
			</div>
			{keepsPlace ? (
				<p className="text-muted-foreground mt-3 text-center text-xs">
					{t('stepAmount.wallet-monthly-caption', {
						amount: `${donation.currency} ${getDonationDisplayAmount(donation)}`,
					})}
				</p>
			) : null}
		</div>
	);
};
