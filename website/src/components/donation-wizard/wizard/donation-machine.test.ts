import { getContributorCommunityStatsAction } from '@/modules/contributors/contributor.actions';
import { createActor, waitFor } from 'xstate';
import { donationWizardMachine } from './donation-machine';
import { getActiveWizardStep } from './get-active-wizard-step';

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
	it('starts with the currency it was opened with', async () => {
		const actor = await startAtAmountStep();

		expect(actor.getSnapshot().context.currency).toBe('EUR');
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

	it('falls back to the page currency when returning from Stripe without a stored context', () => {
		const actor = createActor(donationWizardMachine).start();
		actor.send({ type: 'OPEN_FROM_STRIPE_RETURN', context: null, sessionId: 'cs_123', currency: 'CHF' });

		expect(actor.getSnapshot().context.currency).toBe('CHF');
	});
});

describe('donationWizardMachine while community stats load', () => {
	const openWithPendingStats = () => {
		let resolveStats: ((value: Awaited<ReturnType<typeof getContributorCommunityStatsAction>>) => void) | undefined;
		jest
			.mocked(getContributorCommunityStatsAction)
			.mockImplementationOnce(() => new Promise((resolve) => (resolveStats = resolve)));
		const actor = createActor(donationWizardMachine).start();
		actor.send({ type: 'OPEN', currency: 'CHF' });
		expect(actor.getSnapshot().matches('loadingCommunityStats')).toBe(true);

		return { actor, finishLoading: () => resolveStats?.({ success: false, error: 'Unavailable.' }) };
	};

	it('keeps amount step input entered before the stats arrive', async () => {
		const { actor, finishLoading } = openWithPendingStats();
		actor.send({ type: 'SET_MONTHLY_INCOME', value: 8000 });
		actor.send({ type: 'SET_CADENCE', value: 'one-time' });
		finishLoading();
		await waitFor(actor, (snapshot) => snapshot.matches('stepAmount'));

		expect(actor.getSnapshot().context).toMatchObject({ monthlyIncome: 8000, cadence: 'one-time' });
	});

	it('continues to the plan step when submitted before the stats arrive', async () => {
		const { actor, finishLoading } = openWithPendingStats();
		actor.send({ type: 'SET_PRESET_AMOUNT', value: 50 });
		expect(getActiveWizardStep(actor.getSnapshot())).toBe('stepAmount');
		actor.send({ type: 'SUBMIT' });
		// The modal tracks the amount confirmation when the shown step changes.
		expect(getActiveWizardStep(actor.getSnapshot())).toBe('stepPlanMonthly');
		finishLoading();
		await waitFor(actor, (snapshot) => snapshot.matches('stepPlanMonthly'));

		expect(actor.getSnapshot().context).toMatchObject({ selectedAmount: 50, selectedTier: '1x' });
	});
});
