import type { PaidCheckoutDonation } from '@/modules/stripe-payments/stripe-payment.types';
import {
	getDonationBarEventProperties,
	getDonationCompletedEvent,
	getDonationFunnelEvent,
	getWalletPaymentMethod,
} from './donation-analytics';
import { type DonationWizardContext, getInitialWizardContext } from './donation-wizard-context';

const context = (overrides: Partial<DonationWizardContext>): DonationWizardContext => ({
	...getInitialWizardContext('CHF'),
	...overrides,
});

describe('getDonationFunnelEvent', () => {
	it('ignores events that did not change the step', () => {
		expect(getDonationFunnelEvent('SUBMIT', false, context({}))).toBeNull();
		expect(getDonationFunnelEvent('SET_CADENCE', true, context({}))).toBeNull();
	});

	it('leaves out the preselected payment method before the donor chose one', () => {
		const event = getDonationFunnelEvent(
			'SUBMIT',
			true,
			context({ currency: 'USD', selectedAmount: 50, cadence: 'one-time' }),
		);

		expect(event).toEqual({
			name: 'donation_amount_confirmed',
			properties: { value: 50, currency: 'USD', donation_type: 'one_time', payment_method: undefined },
		});
	});

	it('reports the charged amount including covered transaction costs for online payments', () => {
		const event = getDonationFunnelEvent(
			'START_STRIPE_CHECKOUT',
			true,
			context({ selectedAmount: 50, cadence: 'monthly', paymentMethod: 'online', coverTransactionCosts: true }),
		);

		expect(event?.name).toBe('donation_online_payment_click');
		expect(event?.properties).toMatchObject({ donation_type: 'recurring', payment_method: 'credit_card' });
		expect(event?.properties.value).toBeGreaterThan(50);
	});

	it('uses the completed donation summary after payment', () => {
		const event = getDonationFunnelEvent(
			'DONATION_ONBOARDING_PERSONAL_COMPLETE',
			true,
			context({ paymentMethod: 'qr', completedDonationSummary: { amount: 120, currency: 'CHF', cadence: 'one-time' } }),
		);

		expect(event).toEqual({
			name: 'donation_account_confirmed',
			properties: { value: 120, currency: 'CHF', donation_type: 'one_time', payment_method: 'qr' },
		});
	});
});

describe('getDonationCompletedEvent', () => {
	const donation: PaidCheckoutDonation = {
		checkoutSessionId: 'cs_123',
		amount: 51.5,
		currency: 'CHF',
		recurring: true,
		paymentMethodType: 'card',
		donorStatus: 'returning',
	};

	it('builds the GA4 purchase parameters from the paid checkout', () => {
		expect(getDonationCompletedEvent(donation)).toEqual({
			name: 'donation_completed',
			properties: {
				value: 51.5,
				currency: 'CHF',
				donation_type: 'recurring',
				payment_method: 'credit_card',
				donor_status: 'returning',
				transaction_id: 'cs_123',
				items: [{ item_id: 'donation', item_name: 'Donation', price: 51.5, quantity: 1 }],
			},
		});
	});

	it.each([
		['card', 'credit_card'],
		['twint', 'twint'],
		['apple_pay', 'apple_pay'],
		['google_pay', 'google_pay'],
		['sepa_debit', 'unknown'],
		[undefined, 'unknown'],
	])('maps the checkout payment method type %s to %s', (paymentMethodType, expected) => {
		const event = getDonationCompletedEvent({ ...donation, paymentMethodType });

		expect(event.properties.payment_method).toBe(expected);
	});

	it.each([
		['apple_pay', 'apple_pay'],
		['google_pay', 'google_pay'],
		['link', 'unknown'],
	])('reports the donation bar wallet %s as %s', (expressPaymentType, expected) => {
		const event = getDonationCompletedEvent(donation, expressPaymentType);

		expect(event.properties.payment_method).toBe(expected);
	});
});

describe('getWalletPaymentMethod', () => {
	it.each([
		[{ applePay: true, googlePay: false }, 'apple_pay'],
		[{ applePay: false, googlePay: true }, 'google_pay'],
		// The button shows Apple Pay first
		[{ applePay: true, googlePay: true }, 'apple_pay'],
		[{ applePay: false, googlePay: false }, null],
		[undefined, null],
	])('names the wallet of %j as %s', (wallets, expected) => {
		expect(getWalletPaymentMethod(wallets)).toBe(expected);
	});
});

describe('getDonationBarEventProperties', () => {
	it('shapes the donation form wallet events like the funnel events', () => {
		expect(getDonationBarEventProperties(50, 'CHF', 'monthly', 'apple_pay')).toEqual({
			value: 50,
			currency: 'CHF',
			donation_type: 'recurring',
			payment_method: 'apple_pay',
		});
	});

	it('keeps the payment method key for clicks on the form buttons, where none is chosen yet', () => {
		const properties = getDonationBarEventProperties(120, 'EUR', 'one-time');

		expect(properties).toEqual({ value: 120, currency: 'EUR', donation_type: 'one_time', payment_method: undefined });
		expect(properties).toHaveProperty('payment_method');
	});
});
