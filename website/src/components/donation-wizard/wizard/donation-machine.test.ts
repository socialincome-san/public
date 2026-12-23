import { getContributorCommunityStatsAction } from '@/modules/contributors/contributor.actions';
import { createActor, waitFor } from 'xstate';
import { getDonationBaseAmount, getInitialDonationContext } from '../utils/donation-amount';
import { donationWizardMachine } from './donation-machine';

jest.mock('@/modules/contributors/contributor.actions', () => ({
	getContributorCommunityStatsAction: jest.fn().mockResolvedValue({ success: false, error: 'Unavailable.' }),
}));

const startAtAmountStep = async () => {
	const actor = createActor(donationWizardMachine).start();
	actor.send({ type: 'OPEN', currency: 'EUR' });
	await waitFor(actor, (snapshot) => snapshot.matches('stepAmount'));

	return actor;
};

describe('donationWizardMachine currency', () => {
	it('starts with the currency and country income it was opened with', async () => {
		const actor = createActor(donationWizardMachine).start();
		actor.send({ type: 'OPEN', currency: 'EUR', monthlyIncome: 8349 });
		await waitFor(actor, (snapshot) => snapshot.matches('stepAmount'));

		expect(actor.getSnapshot().context.currency).toBe('EUR');
		expect(actor.getSnapshot().context.monthlyIncome).toBe(8300);
		expect(actor.getSnapshot().hasTag('currencyEditable')).toBe(true);
	});

	it('keeps the chosen currency and amount through the plan and payment steps', async () => {
		const actor = await startAtAmountStep();
		actor.send({ type: 'SET_PRESET_AMOUNT', value: 50 });
		actor.send({ type: 'SET_CURRENCY', value: 'USD' });
		actor.send({ type: 'SUBMIT' });
		actor.send({ type: 'SET_CURRENCY', value: 'CHF' });
		actor.send({ type: 'PROCEED_TO_PAYMENT' });

		const snapshot = actor.getSnapshot();
		expect(snapshot.matches('stepPayment')).toBe(true);
		expect(snapshot.context).toMatchObject({ currency: 'CHF', selectedAmount: 50 });
	});

	it('locks the currency once checkout has started', async () => {
		const actor = await startAtAmountStep();
		actor.send({ type: 'SUBMIT' });
		actor.send({ type: 'PROCEED_TO_PAYMENT' });
		actor.send({ type: 'SET_PAYMENT_METHOD', value: 'online' });
		actor.send({ type: 'START_STRIPE_CHECKOUT' });
		actor.send({ type: 'SET_CURRENCY', value: 'USD' });

		const snapshot = actor.getSnapshot();
		expect(snapshot.matches('stepStripeCheckout')).toBe(true);
		expect(snapshot.hasTag('currencyEditable')).toBe(false);
		expect(snapshot.context.currency).toBe('EUR');
	});

	describe('a late checkout answer', () => {
		const startCheckout = (actor: Awaited<ReturnType<typeof startAtAmountStep>>, requestId: string) => {
			actor.send({ type: 'SUBMIT' });
			actor.send({ type: 'PROCEED_TO_PAYMENT' });
			actor.send({ type: 'SET_PAYMENT_METHOD', value: 'online' });
			actor.send({ type: 'START_STRIPE_CHECKOUT' });
			actor.send({ type: 'STRIPE_CHECKOUT_REQUESTED', requestId });
		};
		const answer = (requestId: string) =>
			({
				type: 'STRIPE_CHECKOUT_READY',
				requestId,
				clientSecret: requestId,
				sessionId: requestId,
				publishableKey: 'pk',
			}) as const;

		it('does not replace the checkout started after going back', async () => {
			const actor = await startAtAmountStep();
			startCheckout(actor, 'first');
			actor.send({ type: 'BACK' });
			actor.send({ type: 'START_STRIPE_CHECKOUT' });
			actor.send({ type: 'STRIPE_CHECKOUT_REQUESTED', requestId: 'second' });
			actor.send(answer('second'));
			actor.send(answer('first'));

			expect(actor.getSnapshot().context.stripeCheckoutSessionId).toBe('second');
		});

		it('does not fill a checkout started after closing the wizard', async () => {
			const actor = await startAtAmountStep();
			startCheckout(actor, 'first');
			actor.send({ type: 'CLOSE' });
			actor.send({ type: 'OPEN', currency: 'EUR' });
			await waitFor(actor, (snapshot) => snapshot.matches('stepAmount'));
			startCheckout(actor, 'second');
			actor.send(answer('first'));
			actor.send({ type: 'STRIPE_CHECKOUT_ERROR', requestId: 'first', message: 'Late.' });

			expect(actor.getSnapshot().context).toMatchObject({
				stripeCheckoutStatus: 'loading',
				stripeCheckoutSessionId: null,
			});
		});
	});

	it('falls back to the page currency when returning from Stripe without a stored context', () => {
		const actor = createActor(donationWizardMachine).start();
		actor.send({ type: 'OPEN_FROM_STRIPE_RETURN', context: null, sessionId: 'cs_123', currency: 'CHF' });

		expect(actor.getSnapshot().context.currency).toBe('CHF');
	});
});

describe('donationWizardMachine community stats', () => {
	const stats = { supporterCount: 1200, countryCount: 40 };

	const holdStatsRequest = () => {
		let resolveStats: ((value: Awaited<ReturnType<typeof getContributorCommunityStatsAction>>) => void) | undefined;
		jest
			.mocked(getContributorCommunityStatsAction)
			.mockImplementationOnce(() => new Promise((resolve) => (resolveStats = resolve)));

		return () => resolveStats?.({ success: true, data: stats });
	};

	it('shows the amount step at once and adds the stats when they arrive', async () => {
		const finishLoading = holdStatsRequest();
		const actor = createActor(donationWizardMachine).start();
		actor.send({ type: 'OPEN', currency: 'CHF' });
		actor.send({ type: 'SET_MONTHLY_INCOME', value: 8000 });

		expect(actor.getSnapshot().matches('stepAmount')).toBe(true);
		expect(actor.getSnapshot().context).toMatchObject({ monthlyIncome: 8000, communityStats: null });

		finishLoading();
		await waitFor(actor, (snapshot) => snapshot.context.communityStats !== null);
		expect(actor.getSnapshot().matches('stepAmount')).toBe(true);
		expect(actor.getSnapshot().context).toMatchObject({ monthlyIncome: 8000, communityStats: stats });
	});

	it('lets the donor move on before the stats arrive', () => {
		holdStatsRequest();
		const actor = createActor(donationWizardMachine).start();
		actor.send({ type: 'OPEN', currency: 'CHF' });
		actor.send({ type: 'SET_PRESET_AMOUNT', value: 50 });
		actor.send({ type: 'SUBMIT' });
		actor.send({ type: 'PROCEED_TO_PAYMENT' });

		expect(actor.getSnapshot().matches('stepPayment')).toBe(true);
	});

	it('opens a resumed donation on its step before the stats arrive', () => {
		holdStatsRequest();
		const actor = createActor(donationWizardMachine).start();
		actor.send({
			type: 'RESUME',
			context: { ...getInitialDonationContext('CHF'), selectedAmount: 50, paymentMethod: 'online' },
			step: 'stepStripeCheckout',
		});

		expect(actor.getSnapshot().matches('stepStripeCheckout')).toBe(true);
	});

	it('drops stats that arrive after the wizard was closed', async () => {
		const finishLoading = holdStatsRequest();
		const actor = createActor(donationWizardMachine).start();
		actor.send({ type: 'OPEN', currency: 'CHF' });
		actor.send({ type: 'CLOSE' });
		finishLoading();
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(actor.getSnapshot().context.communityStats).toBeNull();
	});
});

describe('donationWizardMachine payback link', () => {
	const openForPayback = () => {
		const actor = createActor(donationWizardMachine).start();
		actor.send({ type: 'OPEN_FOR_PAYBACK', payback: { amount: 50, name: 'Mike' }, currency: 'CHF' });

		return actor;
	};

	it('opens on the one-time plan with the amount of the link', () => {
		const snapshot = openForPayback().getSnapshot();

		expect(snapshot.matches('stepPlanOneTime')).toBe(true);
		expect(snapshot.context).toMatchObject({ cadence: 'one-time', customAmount: 50, currency: 'CHF' });
	});

	it('adds 20 % on request and pays that amount', () => {
		const actor = openForPayback();
		actor.send({ type: 'SET_PAYBACK_EXTRA', value: true });
		actor.send({ type: 'PROCEED_TO_PAYMENT' });

		const snapshot = actor.getSnapshot();
		expect(snapshot.matches('stepPayment')).toBe(true);
		expect(snapshot.context).toMatchObject({ cadence: 'one-time', customAmount: 60 });
		expect(getDonationBaseAmount(snapshot.context)).toBe(60);
	});

	it('neither goes back to the 1 % amount step nor switches to monthly', () => {
		const actor = openForPayback();
		actor.send({ type: 'BACK' });
		actor.send({ type: 'SET_CADENCE', value: 'monthly' });

		expect(actor.getSnapshot().matches('stepPlanOneTime')).toBe(true);
	});

	it('keeps the amount of the link when the donor changes the currency', () => {
		const actor = openForPayback();
		actor.send({ type: 'SET_CURRENCY', value: 'EUR' });

		expect(actor.getSnapshot().context).toMatchObject({
			currency: 'EUR',
			customAmount: 50,
			payback: { amount: 50, name: 'Mike' },
		});
	});

	it('ignores a late QR bill in the currency chosen before', () => {
		const actor = openForPayback();
		const submitQrContact = (requestId: string) => {
			actor.send({ type: 'START_QR_FLOW' });
			actor.send({
				type: 'QR_CONTACT_SUBMIT',
				requestId,
				donor: { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' },
				language: 'en',
			});
		};
		const sendBill = (requestId: string, currency: 'CHF' | 'EUR') =>
			actor.send({
				type: 'QR_BILL_READY',
				requestId,
				contributorReferenceId: requestId,
				contributionReferenceId: requestId,
				display: {
					qrBillSvg: '',
					amount: 50,
					currency,
					creditor: { account: '', address: '', buildingNumber: 1, zip: 8000, city: '', country: 'CH', name: '' },
					reference: requestId,
				},
			});

		actor.send({ type: 'PROCEED_TO_PAYMENT' });
		submitQrContact('first');
		actor.send({ type: 'BACK' });
		actor.send({ type: 'SET_CURRENCY', value: 'EUR' });
		submitQrContact('second');
		sendBill('first', 'CHF');
		actor.send({ type: 'QR_BILL_ERROR', requestId: 'first', error: 'failed' });

		expect(actor.getSnapshot().matches('stepQrContact')).toBe(true);
		expect(actor.getSnapshot().context.qrBillStatus).toBe('loading');

		sendBill('second', 'EUR');
		expect(actor.getSnapshot().matches('stepQrBill')).toBe(true);
		expect(actor.getSnapshot().context).toMatchObject({ currency: 'EUR', qrBillDisplay: { currency: 'EUR' } });
	});

	it('forgets the payback link once closed', () => {
		const actor = openForPayback();
		actor.send({ type: 'CLOSE' });
		actor.send({ type: 'OPEN', currency: 'CHF' });

		expect(actor.getSnapshot().context.payback).toBeUndefined();
	});
});
