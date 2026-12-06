'use client';

import { ContributorReferralSource } from '@/generated/prisma/enums';
import { updateContributorReferralAfterWizardQrAction } from '@/modules/qr-bills/qr-bill.actions';
import { updateContributorReferralAfterWizardCheckoutAction } from '@/modules/stripe-payments/stripe-payment.actions';
import { Button } from '@socialincome/design-system/actions/button/button';
import { RadioGroup, RadioGroupItem } from '@socialincome/design-system/forms/radio-group/radio-group';
import { CheckoutFooter } from '@socialincome/design-system/navigation/checkout-footer/checkout-footer';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useOnboardingAmountLine } from '../../hooks/use-onboarding-amount-line';
import { OnboardingSkipFallback } from '../../shared/onboarding-skip-fallback';
import { OnboardingSuccessHeader } from '../../shared/onboarding-success-header';
import type { DonationWizardStepProps } from '../../wizard/types';
import { WIZARD_REFERRAL_OPTIONS } from './wizard-referral-options';

export const ReferralStep = ({ state, send }: DonationWizardStepProps) => {
	const t = useTranslations('donation-wizard');
	const { wizardPaymentSource, stripeCheckoutSessionId, qrContributorReferenceId, qrDonor, completedDonationSummary } =
		state.context;
	const amountLine = useOnboardingAmountLine(completedDonationSummary);

	const [selectedReferral, setSelectedReferral] = useState<ContributorReferralSource | undefined>();
	const [submitting, setSubmitting] = useState(false);

	const hasStripeReferralContext = wizardPaymentSource === 'stripe' && Boolean(stripeCheckoutSessionId);
	const hasQrReferralContext = wizardPaymentSource === 'qr' && Boolean(qrContributorReferenceId) && Boolean(qrDonor);
	const hasReferralContext = hasStripeReferralContext || hasQrReferralContext;

	const onSubmit = async () => {
		if (!hasReferralContext || selectedReferral === undefined) {
			return;
		}

		setSubmitting(true);

		try {
			if (hasStripeReferralContext && stripeCheckoutSessionId) {
				const result = await updateContributorReferralAfterWizardCheckoutAction({
					stripeCheckoutSessionId,
					referral: selectedReferral,
				});

				if (!result.success) {
					toast.error(t('onboarding.referral.updateError'));
					setSubmitting(false);

					return;
				}

				send({ type: 'DONATION_ONBOARDING_REFERRAL_COMPLETE' });

				return;
			}

			if (hasQrReferralContext && qrContributorReferenceId && qrDonor) {
				const result = await updateContributorReferralAfterWizardQrAction({
					paymentReferenceId: qrContributorReferenceId,
					expectedEmail: qrDonor.email,
					referral: selectedReferral,
				});

				if (!result.success) {
					toast.error(t('onboarding.referral.updateError'));
					setSubmitting(false);

					return;
				}

				send({ type: 'DONATION_ONBOARDING_REFERRAL_COMPLETE' });
			}
		} catch {
			toast.error(t('onboarding.referral.updateError'));
			setSubmitting(false);
		}
	};

	if (!hasReferralContext) {
		return (
			<OnboardingSkipFallback
				onContinue={() => send({ type: 'DONATION_ONBOARDING_SKIP_TO_THANK_YOU' })}
				label={t('onboarding.continue')}
			/>
		);
	}

	return (
		<div className="flex w-full flex-col px-4 pt-5 pb-6 sm:px-6 sm:pb-9 md:px-9" data-testid="donation-wizard-step-referral">
			<OnboardingSuccessHeader amountLine={amountLine} />

			<div className="flex flex-col gap-5">
				<div className="grid gap-6 pt-5 sm:grid-cols-[minmax(0,1fr)_minmax(220px,1fr)]">
					<div className="flex flex-col gap-2">
						<p className="text-foreground text-base leading-none font-medium">{t('onboarding.referral.question')}</p>
						<p className="text-muted-foreground text-sm leading-normal">{t('onboarding.referral.description')}</p>
					</div>
					<RadioGroup
						value={selectedReferral}
						onValueChange={(value) => {
							const option = WIZARD_REFERRAL_OPTIONS.find((referralOption) => referralOption.value === value);
							if (option) {
								setSelectedReferral(option.value);
							}
						}}
					>
						{WIZARD_REFERRAL_OPTIONS.map(({ value, labelKey }) => {
							const optionId = `donation-wizard-referral-${value}`;

							return (
								<div key={value} className="flex items-center gap-3">
									<RadioGroupItem id={optionId} value={value} data-testid={`radio-card-${value}`} />
									<label htmlFor={optionId} className="text-foreground cursor-pointer text-sm font-medium">
										{t(`onboarding.referral.options.${labelKey}`)}
									</label>
								</div>
							);
						})}
					</RadioGroup>
				</div>

				<div className="bg-background border-muted shadow-dock sticky bottom-0 z-10 -mx-4 -mb-6 border-t px-4 pt-4 pb-6 sm:-mx-6 sm:-mb-9 sm:px-6 sm:pt-6 sm:pb-9 md:-mx-9 md:px-9">
					<CheckoutFooter
						back={
							<Button
								type="button"
								variant="outline"
								data-testid="donation-wizard-referral-skip"
								disabled={submitting}
								onClick={() => send({ type: 'DONATION_ONBOARDING_SKIP_TO_THANK_YOU' })}
							>
								{t('onboarding.referral.skip')}
							</Button>
						}
						primary={
							<Button
								type="button"
								data-testid="donation-wizard-referral-submit"
								disabled={selectedReferral === undefined || submitting}
								onClick={() => void onSubmit()}
							>
								{submitting ? t('onboarding.referral.submitting') : t('onboarding.referral.submit')}
							</Button>
						}
					/>
				</div>
			</div>
		</div>
	);
};
