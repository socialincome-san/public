'use client';

import { Button } from '@socialincome/design-system/actions/button/button';
import { cn } from '@socialincome/design-system/cn';
import { Alert, AlertDescription, AlertTitle } from '@socialincome/design-system/feedback/alert/alert';
import { CheckoutFooter } from '@socialincome/design-system/navigation/checkout-footer/checkout-footer';
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js/pure';
import { useTranslations } from 'next-intl';
import { getDonationWizardCardClass } from '../../utils/donation-wizard-layout';
import type { DonationWizardStepProps } from '../../wizard/types';
import { requestStripeEmbeddedCheckout } from './request-stripe-embedded-checkout';

const stripeCheckoutFrameClass = 'min-h-[520px]';

export const StripeCheckoutStep = ({ state, send }: DonationWizardStepProps) => {
	const t = useTranslations('donation-wizard');
	const { context } = state;
	const { stripeClientSecret, stripePublishableKey, stripeCheckoutStatus } = context;

	const isSessionReady = stripeCheckoutStatus === 'ready' && Boolean(stripeClientSecret) && Boolean(stripePublishableKey);
	const stripePromise = isSessionReady && stripePublishableKey ? loadStripe(stripePublishableKey) : null;
	const isLoading = stripeCheckoutStatus === 'loading';

	const retryCheckout = () => {
		send({ type: 'STRIPE_CHECKOUT_RETRY' });
		void requestStripeEmbeddedCheckout({ ...context, paymentMethod: 'online' }, send);
	};

	return (
		<div
			className={cn(getDonationWizardCardClass('stepStripeCheckout'), 'flex w-full flex-col overflow-hidden')}
			data-testid="donation-wizard-step-stripe-checkout"
		>
			{stripeCheckoutStatus === 'error' && (
				<div className="flex flex-col gap-4">
					<Alert variant="destructive">
						<AlertTitle>{t('stepStripeCheckout.errorTitle')}</AlertTitle>
						<AlertDescription>{t('stepStripeCheckout.errorDescription')}</AlertDescription>
					</Alert>
					<CheckoutFooter
						primary={
							<Button type="button" onClick={retryCheckout}>
								{t('stepStripeCheckout.try-again')}
							</Button>
						}
					/>
				</div>
			)}

			{stripeCheckoutStatus !== 'error' && (
				<div className={cn('relative w-full', stripeCheckoutFrameClass)}>
					{isLoading && (
						<div className="flex items-center justify-center p-6">
							<p className="text-muted-foreground text-sm">{t('stepStripeCheckout.loading')}</p>
						</div>
					)}

					{isSessionReady && stripePromise && stripeClientSecret && (
						<div className="w-full [&_iframe]:w-full [&_iframe]:max-w-none">
							<EmbeddedCheckoutProvider
								key={stripeClientSecret}
								stripe={stripePromise}
								options={{
									clientSecret: stripeClientSecret,
									onComplete: () => send({ type: 'STRIPE_CHECKOUT_COMPLETE' }),
								}}
							>
								<EmbeddedCheckout />
							</EmbeddedCheckoutProvider>
						</div>
					)}
				</div>
			)}
		</div>
	);
};
