'use client';

import { useWebsiteCurrency } from '@/lib/i18n/website-currency';
import { useState } from 'react';
import {
	type Cadence,
	type DonationAmountContext,
	type PresetAmount,
	getInitialDonationContext,
} from '../utils/donation-amount';
import { selectStep1FormView } from '../wizard/donation-machine-selectors';
import { useInitialMonthlyIncome } from './use-initial-monthly-income';

export const useDonationFormState = (
	initial?: Partial<Pick<DonationAmountContext, 'monthlyIncome' | 'selectedAmount' | 'customAmount' | 'cadence'>>,
) => {
	const currency = useWebsiteCurrency();
	const initialMonthlyIncome = useInitialMonthlyIncome();
	const defaults = getInitialDonationContext(currency, initialMonthlyIncome);
	// Undefined until the donor uses the form, so the country income still applies when it streams in after the first
	// render, but never changes an amount the donor already chose
	const [editedMonthlyIncome, setEditedMonthlyIncome] = useState<number | null | undefined>(
		initial?.monthlyIncome ?? undefined,
	);
	const monthlyIncome = editedMonthlyIncome === undefined ? defaults.monthlyIncome : editedMonthlyIncome;
	const [selectedAmount, setSelectedAmount] = useState<DonationAmountContext['selectedAmount']>(
		initial?.selectedAmount ?? defaults.selectedAmount,
	);
	const [customAmount, setCustomAmount] = useState(initial?.customAmount ?? defaults.customAmount);
	const [cadence, setCadence] = useState<Cadence>(initial?.cadence ?? defaults.cadence);

	const context: DonationAmountContext = {
		currency,
		monthlyIncome,
		selectedAmount,
		customAmount,
		cadence,
		selectedTier: '1x',
		paymentMethod: 'qr',
		chargeMonthlyHalfOfOneTimeAmount: false,
		coverTransactionCosts: true,
		oneTimePlanChoice: 'one-time',
		returnsToOneTimePlanStep: false,
	};

	const view = selectStep1FormView(context);

	const selectOnePercent = () => {
		setEditedMonthlyIncome(monthlyIncome);
		setSelectedAmount(null);
		setCustomAmount(null);
	};

	const setMonthlyIncomeValue = (value: number | null) => {
		setEditedMonthlyIncome(value);
		setSelectedAmount(null);
		setCustomAmount(null);
	};

	const setPresetAmount = (value: PresetAmount | 'other') => {
		setSelectedAmount(value);
		setCustomAmount(null);
	};

	const setCustomAmountValue = (value: number | null) => {
		setCustomAmount(value);
		if (value !== null) {
			setSelectedAmount('other');
		}
	};

	return {
		context,
		monthlyIncome,
		selectedAmount,
		customAmount,
		cadence,
		onePercent: view.onePercent,
		onePercentSelected: view.onePercentSelected,
		resolvedAmount: view.resolvedAmount,
		isValid: view.isValid,
		selectOnePercent,
		setMonthlyIncome: setMonthlyIncomeValue,
		setPresetAmount,
		setCustomAmount: setCustomAmountValue,
		setCadence,
	};
};
