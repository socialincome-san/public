import {
	DONATION_CUSTOM_AMOUNT_MAX,
	getBeneficiaryImpact,
	getDonationBaseAmount,
	getDonationDisplayAmount,
	getFormWalletDonation,
	getInitialDonationContext,
	getMonthlyPlanBaseAmount,
	getMonthlyUpsellAmount,
	getOnePercentAmount,
	getOnlineTransactionCost,
	getPaybackAmountWithExtra,
	getTierAmounts,
	isAmountValid,
	PAYBACK_AMOUNT_MAX,
	resolveAmount,
	type DonationAmountContext,
} from './donation-amount';

const withContext = (overrides: Partial<DonationAmountContext>): DonationAmountContext => ({
	...getInitialDonationContext('CHF'),
	...overrides,
});

describe('donation-amount', () => {
	describe('getInitialDonationContext', () => {
		test('uses the country income rounded to the supported step', () => {
			expect(getInitialDonationContext('CHF', 8349).monthlyIncome).toBe(8300);
		});

		test('clamps country income to the supported range', () => {
			expect(getInitialDonationContext('CHF', 50).monthlyIncome).toBe(100);
			expect(getInitialDonationContext('CHF', 20_000).monthlyIncome).toBe(16000);
		});

		test('keeps the existing default when no country income exists', () => {
			expect(getInitialDonationContext('CHF', null).monthlyIncome).toBe(5000);
		});
	});

	describe('getFormWalletDonation', () => {
		test('charges the amount of the form monthly, online and without transaction costs', () => {
			const donation = getFormWalletDonation(
				'EUR',
				{ monthlyIncome: 7500, selectedAmount: null, customAmount: null },
				'campaign_1',
			);

			expect(donation).toMatchObject({
				currency: 'EUR',
				cadence: 'monthly',
				paymentMethod: 'online',
				coverTransactionCosts: false,
				campaignId: 'campaign_1',
			});
			expect(getDonationDisplayAmount(donation)).toBe(75);
		});

		test('charges a custom amount as entered', () => {
			const donation = getFormWalletDonation('CHF', { monthlyIncome: 5000, selectedAmount: 'other', customAmount: 40 });

			expect(getDonationDisplayAmount(donation)).toBe(40);
		});
	});

	describe('getOnlineTransactionCost', () => {
		test('returns 3% of the base amount rounded to two decimals', () => {
			expect(getOnlineTransactionCost(100)).toBe(3);
			expect(getOnlineTransactionCost(75)).toBe(2.25);
		});

		test('returns 0 for non-positive amounts', () => {
			expect(getOnlineTransactionCost(0)).toBe(0);
			expect(getOnlineTransactionCost(-10)).toBe(0);
		});
	});

	describe('resolveAmount', () => {
		test('uses one percent of monthly income by default', () => {
			expect(resolveAmount(withContext({ monthlyIncome: 7500, selectedAmount: null }))).toBe(75);
		});

		test('uses preset amount when selected', () => {
			expect(resolveAmount(withContext({ selectedAmount: 50 }))).toBe(50);
		});

		test('uses custom amount when other is selected', () => {
			expect(resolveAmount(withContext({ selectedAmount: 'other', customAmount: 42 }))).toBe(42);
		});

		test('returns null for invalid custom amount', () => {
			expect(resolveAmount(withContext({ selectedAmount: 'other', customAmount: null }))).toBeNull();
		});
	});

	describe('getDonationDisplayAmount', () => {
		test('adds transaction cost when covering fees for online payments', () => {
			const context = withContext({
				monthlyIncome: 7500,
				selectedAmount: null,
				paymentMethod: 'online',
				coverTransactionCosts: true,
			});

			expect(getDonationDisplayAmount(context)).toBe(77.25);
		});

		test('does not add transaction cost for QR payments', () => {
			const context = withContext({
				monthlyIncome: 7500,
				selectedAmount: null,
				paymentMethod: 'qr',
				coverTransactionCosts: true,
			});

			expect(getDonationDisplayAmount(context)).toBe(75);
		});
	});

	describe('getDonationBaseAmount', () => {
		test('doubles monthly amount for 2x tier', () => {
			const context = withContext({
				cadence: 'monthly',
				monthlyIncome: 7500,
				selectedAmount: null,
				selectedTier: '2x',
			});

			expect(getDonationBaseAmount(context)).toBe(150);
		});

		test('uses monthly upsell amount for one-time to monthly conversion', () => {
			const context = withContext({
				cadence: 'monthly',
				monthlyIncome: 7500,
				selectedAmount: null,
				chargeMonthlyHalfOfOneTimeAmount: true,
			});

			expect(getMonthlyPlanBaseAmount(context)).toBe(38);
			expect(getDonationBaseAmount(context)).toBe(38);
		});
	});

	describe('getMonthlyUpsellAmount', () => {
		test('rounds half of one-time amount with a minimum of 1', () => {
			expect(getMonthlyUpsellAmount(75)).toBe(38);
			expect(getMonthlyUpsellAmount(1)).toBe(1);
		});
	});

	describe('getTierAmounts', () => {
		test('returns 1x and 2x amounts', () => {
			expect(getTierAmounts(50)).toEqual({ tier1x: 50, tier2x: 100 });
		});
	});

	describe('getOnePercentAmount', () => {
		test('rounds monthly income divided by 100', () => {
			expect(getOnePercentAmount(7550)).toBe(76);
		});
	});

	describe('isAmountValid', () => {
		test('is true when resolveAmount returns a value', () => {
			expect(isAmountValid(withContext({ monthlyIncome: 6000, selectedAmount: null }))).toBe(true);
		});
	});

	describe('getBeneficiaryImpact', () => {
		test('counts direct beneficiaries with one minimum and indirect beneficiaries by factor six', () => {
			expect(getBeneficiaryImpact(29)).toEqual({ directCount: 1, indirectCount: 6 });
			expect(getBeneficiaryImpact(60)).toEqual({ directCount: 2, indirectCount: 12 });
			expect(getBeneficiaryImpact(90)).toEqual({ directCount: 3, indirectCount: 18 });
		});
	});
});

describe('getPaybackAmountWithExtra', () => {
	it.each([
		[50, 60],
		[33, 40],
		[1, 2],
		[2, 3],
	])('adds 20 %%, rounded up, to %i', (amount, expected) => {
		expect(getPaybackAmountWithExtra(amount)).toBe(expected);
	});

	it('stays within the checkout limit for the largest payback amount with covered fees', () => {
		const context = withContext({
			cadence: 'one-time',
			selectedAmount: 'other',
			customAmount: getPaybackAmountWithExtra(PAYBACK_AMOUNT_MAX),
			paymentMethod: 'online',
			coverTransactionCosts: true,
		});

		expect(isAmountValid(context)).toBe(true);
		expect(getDonationDisplayAmount(context)).toBeLessThanOrEqual(DONATION_CUSTOM_AMOUNT_MAX);
	});
});
