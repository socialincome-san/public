'use client';

import { createWizardPendingContributionAction } from '@/modules/qr-bills/qr-bill.actions';
import { cn } from '@socialincome/design-system/cn';
import { Alert, AlertDescription, AlertTitle } from '@socialincome/design-system/feedback/alert/alert';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { getDonationWizardCardClass } from '../../utils/donation-wizard-layout';
import { isWizardQrCurrencySupported, selectPaymentView } from '../../wizard/donation-machine-selectors';
import type { DonationWizardStepProps } from '../../wizard/types';
import { QrWizardStepFooter } from '../step-qr-contact/qr-wizard-step-footer';
import { QrBillPaymentCard } from './qr-bill-payment-card';
import { QrBillPdfDownloadLink } from './qr-bill-pdf-download-link';

export const QrBillStep = ({ state, send }: DonationWizardStepProps) => {
	const t = useTranslations('donation-wizard');
	const { currency } = state.context;
	const view = selectPaymentView(state.context);
	const [confirming, setConfirming] = useState(false);

	const { qrBillDisplay, qrDonor, qrContributorReferenceId, qrContributionReferenceId } = state.context;

	const paymentTypeLabel =
		state.context.cadence === 'monthly' ? t('stepQrBill.paymentTypeStandingOrder') : t('stepQrBill.paymentTypeOneTime');

	const confirmLabel =
		state.context.cadence === 'monthly' ? t('stepQrBill.confirmStandingOrder') : t('stepQrBill.confirmOneTime');

	const canDownloadPdf = Boolean(qrDonor && qrContributorReferenceId && qrContributionReferenceId);

	const onConfirm = async () => {
		if (!qrDonor || !qrContributorReferenceId || !qrContributionReferenceId) {
			toast.error(t('stepQrBill.confirmError'));

			return;
		}

		setConfirming(true);

		try {
			const result = await createWizardPendingContributionAction({
				wizardContext: state.context,
				contributionReferenceId: qrContributionReferenceId,
				userData: {
					email: qrDonor.email,
					firstName: qrDonor.firstName,
					lastName: qrDonor.lastName,
					language: qrDonor.language,
					paymentReferenceId: qrContributorReferenceId,
				},
				currency,
			});

			if (!result.success) {
				toast.error(t('stepQrBill.confirmError'));
				setConfirming(false);

				return;
			}

			send({ type: 'QR_PAYMENT_CONFIRMED' });
		} catch {
			toast.error(t('stepQrBill.confirmError'));
			setConfirming(false);
		}
	};

	if (!qrBillDisplay || !qrContributorReferenceId || !qrContributionReferenceId) {
		return null;
	}

	if (!isWizardQrCurrencySupported(currency)) {
		return null;
	}

	return (
		<div
			className={cn(getDonationWizardCardClass('stepQrBill'), 'text-foreground flex w-full flex-col gap-5 overflow-visible')}
			data-testid="donation-wizard-step-qr-bill"
		>
			<div className="flex w-full items-start gap-4">
				<h3 className="shrink-0 text-lg leading-7 font-medium">{t('stepQrBill.title')}</h3>
				{canDownloadPdf && qrDonor && (
					<div className="flex min-w-0 flex-1 items-start justify-end">
						<QrBillPdfDownloadLink
							wizardContext={state.context}
							currency={currency}
							contributorReferenceId={qrContributorReferenceId}
							contributionReferenceId={qrContributionReferenceId}
							email={qrDonor.email}
							disabled={confirming}
						/>
					</div>
				)}
			</div>

			{state.context.qrExistingAccount && (
				<Alert data-testid="donation-wizard-qr-existing-account">
					<AlertTitle>{t('stepQrBill.existingAccountTitle')}</AlertTitle>
					<AlertDescription>{t('stepQrBill.existingAccountDescription')}</AlertDescription>
				</Alert>
			)}

			<QrBillPaymentCard display={qrBillDisplay} paymentTypeLabel={paymentTypeLabel} />

			{/* Pinned to the bottom of the sheet: on phones the button sat below the whole bill and was easy to miss.
			    The negative offsets and margins match the dialog body's padding, so the bar spans the sheet edge to edge
			    and nothing scrolls by underneath. */}
			<div className="sticky -bottom-6 z-10 -mx-4 -mb-6 sm:-bottom-9 sm:-mx-6 sm:-mb-9 md:-mx-9">
				<QrWizardStepFooter
					surface="dock"
					onContinue={() => void onConfirm()}
					continueLabel={confirming ? t('stepQrBill.confirming') : confirmLabel}
					continueDisabled={confirming}
					summary={{
						amount: view.summary.amount,
						currency,
						showPerMonth: view.summary.showPerMonth,
					}}
				/>
			</div>
		</div>
	);
};
