'use client';

import { trackEvent } from '@/lib/analytics/analytics';
import { useWebsiteCurrency } from '@/lib/i18n/website-currency';
import { useCallback, useMemo, useState } from 'react';
import { DonationFormWallet } from './donation-form-wallet';
import { useDonationFormState } from './hooks/use-donation-form-state';
import { useDonationModal } from './hooks/use-donation-modal';
import { observeDonationForm, useIsDonationFormInView } from './resume-bar/donation-form-visibility';
import { DonationAmountFields } from './steps/step-amount/donation-amount-fields';
import { getFormWalletDonation } from './utils/donation-amount';
import { getDonationBarEventProperties } from './wizard/donation-analytics';
import { selectStep1FormView } from './wizard/donation-machine-selectors';

type Props = {
	campaignId?: string;
	onBeforeOpen?: () => void;
};

export const DonationForm = ({ campaignId, onBeforeOpen }: Props) => {
	const currency = useWebsiteCurrency();
	const { openWizardWithFormAmount } = useDonationModal();
	const form = useDonationFormState();
	const { monthlyIncome, selectedAmount, customAmount, isValid } = form;

	const [element, setElement] = useState<HTMLElement | null>(null);
	const observeForm = useCallback((formElement: HTMLElement | null) => {
		setElement(formElement);

		return observeDonationForm(formElement);
	}, []);
	const isInView = useIsDonationFormInView(element);
	const [wasInView, setWasInView] = useState(false);
	if (isInView && !wasInView) {
		setWasInView(true);
	}

	// Memoized because the wallet button waits again for the amount to settle whenever this object changes.
	const walletDonation = useMemo(
		() => (isValid ? getFormWalletDonation(currency, { monthlyIncome, selectedAmount, customAmount }, campaignId) : null),
		[isValid, currency, monthlyIncome, selectedAmount, customAmount, campaignId],
	);

	return (
		<div data-testid="donation-wizard-hero-form" data-clarity-mask="true" ref={observeForm} className="w-full">
			<DonationAmountFields
				placement="hero"
				currency={currency}
				values={selectStep1FormView(form.context)}
				actions={{
					selectOnePercent: form.selectOnePercent,
					setMonthlyIncome: form.setMonthlyIncome,
					setPresetAmount: form.setPresetAmount,
					setCustomAmount: form.setCustomAmount,
				}}
				onSubmit={(cadence) => {
					if (form.resolvedAmount !== null) {
						// The comparison number for the wallet clicks
						trackEvent('donation_form_cta_click', getDonationBarEventProperties(form.resolvedAmount, currency, cadence));
						onBeforeOpen?.();
						const context = { ...form.context, cadence };
						openWizardWithFormAmount(campaignId ? { ...context, campaignId } : context);
					}
				}}
				walletSlot={
					<DonationFormWallet donation={walletDonation} active={wasInView} visible={isInView} onBeforeOpen={onBeforeOpen} />
				}
			/>
		</div>
	);
};
