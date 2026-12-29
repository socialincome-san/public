import {
	constructStripeWebhookEvent,
	getStripeBalanceTransaction,
	listStripeCheckoutSessionsByPaymentIntent,
	resolveStripeCheckoutSessionIdForCharge,
	retrieveStripeCharge,
	retrieveStripeCustomer,
	retrieveStripeSubscriptionForCharge,
} from '@/integrations/stripe/stripe.integration';
import { getCampaignById, getFallbackCampaign } from '@/modules/campaigns/campaign.service';
import { upsertFromStripeEvent } from '@/modules/contributions/contribution.service';
import {
	findContributorByStripeCustomerOrEmail,
	getOrCreateContributorWithFirebaseAuth,
} from '@/modules/contributors/contributor.service';
import { enrollFirstTimeDonor } from '@/modules/mail/mail-sequences.service';
import { syncStripeSubscription } from '@/modules/subscriptions/subscription.service';
import { handleWebhookEvent } from './stripe-payment.service';

jest.mock('@/integrations/stripe/stripe.integration', () => ({
	cancelStripeSubscription: jest.fn(),
	constructStripeWebhookEvent: jest.fn(),
	createStripeBillingPortalSession: jest.fn(),
	createStripeCheckoutSession: jest.fn(),
	createStripeCustomer: jest.fn(),
	createStripePrice: jest.fn(),
	getStripeBalanceTransaction: jest.fn(),
	listOpenStripeInvoices: jest.fn(),
	listStripeCheckoutSessionsByPaymentIntent: jest.fn(),
	listStripeSubscriptions: jest.fn(),
	mapStripeSubscriptionFields: () => ({
		status: 'active',
		canceledAt: null,
		amount: 50,
		currency: 'CHF',
		interval: 'monthly',
	}),
	resolveStripeCheckoutSessionIdForCharge: jest.fn(),
	resolveStripeResourceId: (value: string | { id: string } | null | undefined) =>
		typeof value === 'string' ? value : (value?.id ?? null),
	retrieveStripeCharge: jest.fn(),
	retrieveStripeCheckoutSession: jest.fn(),
	retrieveStripeCustomer: jest.fn(),
	retrieveStripeSubscription: jest.fn(),
	retrieveStripeSubscriptionForCharge: jest.fn(),
	updateStripeSubscription: jest.fn(),
	voidStripeInvoice: jest.fn(),
}));

jest.mock('./stripe-payment.repository', () => ({}));

jest.mock('@/modules/subscriptions/subscription.service', () => ({
	syncStripeSubscription: jest.fn(),
	updateSubscriptionLifecycle: jest.fn(),
}));

jest.mock('@/modules/campaigns/campaign.service', () => ({
	getCampaignById: jest.fn(),
	getDefaultCampaignForProgram: jest.fn(),
	getFallbackCampaign: jest.fn(),
}));

jest.mock('@/modules/contributors/contributor.service', () => ({
	findContributorByAccountId: jest.fn(),
	findContributorByStripeCustomerOrEmail: jest.fn(),
	getOrCreateContributorForAccount: jest.fn(),
	getOrCreateContributorWithFirebaseAuth: jest.fn(),
	updateContributorSelf: jest.fn(),
}));

jest.mock('@/modules/contributions/contribution.service', () => ({
	upsertFromStripeEvent: jest.fn(),
}));

jest.mock('@/modules/mail/mail-sequences.service', () => ({
	enrollFirstTimeDonor: jest.fn(),
}));

jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: jest.fn(),
}));

jest.mock('@/modules/users/user.service', () => ({
	getUserContactIdByAccountId: jest.fn(),
	getUserStripeCheckoutContext: jest.fn(),
}));

const mockConstructStripeWebhookEvent: jest.Mock = jest.mocked(constructStripeWebhookEvent);
const mockRetrieveStripeCharge: jest.Mock = jest.mocked(retrieveStripeCharge);
const mockGetStripeBalanceTransaction: jest.Mock = jest.mocked(getStripeBalanceTransaction);
const mockRetrieveStripeCustomer: jest.Mock = jest.mocked(retrieveStripeCustomer);
const mockListStripeCheckoutSessionsByPaymentIntent: jest.Mock = jest.mocked(listStripeCheckoutSessionsByPaymentIntent);
const mockRetrieveStripeSubscriptionForCharge: jest.Mock = jest.mocked(retrieveStripeSubscriptionForCharge);
const mockResolveStripeCheckoutSessionIdForCharge: jest.Mock = jest.mocked(resolveStripeCheckoutSessionIdForCharge);
const mockGetOrCreateContributorWithFirebaseAuth: jest.Mock = jest.mocked(getOrCreateContributorWithFirebaseAuth);
const mockFindContributorByStripeCustomerOrEmail: jest.Mock = jest.mocked(findContributorByStripeCustomerOrEmail);
const mockGetFallbackCampaign: jest.Mock = jest.mocked(getFallbackCampaign);
const mockGetCampaignById: jest.Mock = jest.mocked(getCampaignById);
const mockSyncStripeSubscription: jest.Mock = jest.mocked(syncStripeSubscription);
const mockUpsertFromStripeEvent = jest.mocked(upsertFromStripeEvent);
const mockEnrollFirstTimeDonor = jest.mocked(enrollFirstTimeDonor);

const oneTimeCharge = {
	id: 'ch_one_time',
	customer: 'cus_1',
	payment_intent: 'pi_one_time',
	status: 'succeeded',
	amount: 5000,
	currency: 'chf',
	created: 1_760_947_200,
};
const renewalCharge = { ...oneTimeCharge, id: 'ch_renewal', payment_intent: 'pi_renewal' };
const written = {
	success: true,
	data: { contributionId: 'contribution_1', contributorId: 'contributor_1', isNewContributor: false },
};

const handleChargeSucceeded = (charge: typeof oneTimeCharge) => {
	mockConstructStripeWebhookEvent.mockReturnValue({
		success: true,
		data: { type: 'charge.succeeded', data: { object: charge } },
	});
	mockRetrieveStripeCharge.mockResolvedValue({ success: true, data: charge });

	return handleWebhookEvent('body', 'signature', 'whsec_test');
};

const getStoredMetadata = () => mockUpsertFromStripeEvent.mock.calls[0][2].metadata;

describe('checkout session ID on Stripe payment events', () => {
	const consoleInfo = jest.spyOn(console, 'info').mockImplementation(() => undefined);
	const consoleWarn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

	beforeEach(() => {
		jest.clearAllMocks();
		mockGetStripeBalanceTransaction.mockImplementation((value: unknown) => value ?? undefined);
		mockRetrieveStripeCustomer.mockResolvedValue({
			success: true,
			data: { id: 'cus_1', email: 'donor@example.org', name: 'Ada Lovelace' },
		});
		mockListStripeCheckoutSessionsByPaymentIntent.mockResolvedValue({ success: true, data: [] });
		mockGetOrCreateContributorWithFirebaseAuth.mockResolvedValue({
			success: true,
			data: { contributor: { id: 'contributor_1' }, isNewContributor: false },
		});
		mockGetFallbackCampaign.mockResolvedValue({ success: true, data: { id: 'campaign_1' } });
		mockRetrieveStripeSubscriptionForCharge.mockResolvedValue({ success: true, data: null });
		mockSyncStripeSubscription.mockResolvedValue({ success: true, data: { id: 'sub_db_1' } });
		mockUpsertFromStripeEvent.mockResolvedValue({
			success: true,
			data: {
				id: 'contribution_1',
				amount: 50,
				currency: 'CHF',
				amountChf: 50,
				feesChf: 0,
				status: 'succeeded',
				sourceType: 'individual',
				contributorId: 'contributor_1',
				campaignId: 'campaign_1',
				createdAt: new Date(oneTimeCharge.created * 1000),
				updatedAt: null,
			},
		});
	});

	afterAll(() => {
		consoleInfo.mockRestore();
		consoleWarn.mockRestore();
	});

	test('stores the session of a one-time charge, from the sessions listed once', async () => {
		const listedSessions = [{ id: 'cs_one_time', status: 'complete' }];
		mockListStripeCheckoutSessionsByPaymentIntent.mockResolvedValue({ success: true, data: listedSessions });
		mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({ success: true, data: 'cs_one_time' });

		expect(await handleChargeSucceeded(oneTimeCharge)).toEqual(written);
		expect(mockListStripeCheckoutSessionsByPaymentIntent).toHaveBeenCalledTimes(1);
		expect(mockResolveStripeCheckoutSessionIdForCharge).toHaveBeenCalledWith(oneTimeCharge, null, listedSessions);
		expect(getStoredMetadata()).toEqual({
			chargeId: 'ch_one_time',
			customerId: 'cus_1',
			paymentIntentId: 'pi_one_time',
			checkoutSessionId: 'cs_one_time',
		});
	});

	test('marks a renewal of a subscription that started in the portal', async () => {
		mockRetrieveStripeSubscriptionForCharge.mockResolvedValue({
			success: true,
			data: { id: 'sub_1', status: 'active', metadata: { source: 'portal', campaignId: 'campaign_2' } },
		});
		mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({ success: true, data: null });
		mockGetCampaignById.mockResolvedValue({ success: true, data: { id: 'campaign_2' } });

		expect(await handleChargeSucceeded(renewalCharge)).toEqual(written);
		expect(getStoredMetadata()).toMatchObject({ source: 'portal' });
	});

	test('does not mark a renewal whose campaign cannot be found, as it falls to another program', async () => {
		mockRetrieveStripeSubscriptionForCharge.mockResolvedValue({
			success: true,
			data: { id: 'sub_1', status: 'active', metadata: { source: 'portal', campaignId: 'campaign_2' } },
		});
		mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({ success: true, data: null });
		mockGetCampaignById.mockResolvedValue({ success: false, error: 'Campaign not found' });

		expect(await handleChargeSucceeded(renewalCharge)).toEqual(written);
		expect(getStoredMetadata()).not.toHaveProperty('source');
	});

	test('keeps the stored campaign only when the campaign is the fallback', async () => {
		mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({ success: true, data: null });

		await handleChargeSucceeded(oneTimeCharge);
		expect(mockUpsertFromStripeEvent.mock.calls[0][3]).toEqual({ keepStoredCampaign: true });

		mockListStripeCheckoutSessionsByPaymentIntent.mockResolvedValue({
			success: true,
			data: [{ id: 'cs_one_time', status: 'complete', metadata: { campaignId: 'campaign_2' } }],
		});
		await handleChargeSucceeded(oneTimeCharge);
		expect(mockUpsertFromStripeEvent.mock.calls[1][3]).toEqual({ keepStoredCampaign: false });
	});

	test('stores the session that created the subscription on a renewal charge', async () => {
		mockRetrieveStripeSubscriptionForCharge.mockResolvedValue({
			success: true,
			data: { id: 'sub_1', status: 'active', metadata: {} },
		});
		mockResolveStripeCheckoutSessionIdForCharge.mockImplementation((_charge: unknown, subscriptionId: string | null) =>
			Promise.resolve({ success: true, data: subscriptionId === 'sub_1' ? 'cs_original' : null }),
		);

		expect(await handleChargeSucceeded(renewalCharge)).toEqual(written);
		expect(mockResolveStripeCheckoutSessionIdForCharge).toHaveBeenCalledWith(renewalCharge, 'sub_1', []);
		expect(getStoredMetadata()).toEqual({
			chargeId: 'ch_renewal',
			customerId: 'cus_1',
			paymentIntentId: 'pi_renewal',
			checkoutSessionId: 'cs_original',
		});
	});

	test('stores no session for a charge without one', async () => {
		mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({ success: true, data: null });

		expect(await handleChargeSucceeded(oneTimeCharge)).toEqual(written);
		expect(getStoredMetadata()).not.toHaveProperty('checkoutSessionId');
		expect(consoleWarn).not.toHaveBeenCalled();
	});

	test('lets the resolver list the sessions itself when the first listing failed', async () => {
		mockListStripeCheckoutSessionsByPaymentIntent.mockResolvedValue({
			success: false,
			error: 'Could not list Stripe checkout sessions',
		});
		mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({ success: true, data: 'cs_one_time' });

		expect(await handleChargeSucceeded(oneTimeCharge)).toEqual(written);
		expect(mockResolveStripeCheckoutSessionIdForCharge).toHaveBeenCalledWith(oneTimeCharge, null, undefined);
		expect(getStoredMetadata()).toHaveProperty('checkoutSessionId', 'cs_one_time');
	});

	test('still writes the contribution, without the session, when the lookup fails', async () => {
		mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({
			success: false,
			error: 'Could not list Stripe checkout sessions',
		});

		expect(await handleChargeSucceeded(oneTimeCharge)).toEqual(written);
		expect(getStoredMetadata()).not.toHaveProperty('checkoutSessionId');
		expect(consoleWarn).toHaveBeenCalledWith(expect.any(String), {
			chargeId: 'ch_one_time',
			error: 'Could not list Stripe checkout sessions',
		});
	});

	test('updates from a freshly retrieved charge when a parallel webhook stored the charge first', async () => {
		const staleCharge = { ...oneTimeCharge, status: 'pending', balance_transaction: null };
		const freshCharge = { ...oneTimeCharge, balance_transaction: { id: 'txn_1', amount: 5000, fee: 175 } };
		mockFindContributorByStripeCustomerOrEmail.mockResolvedValue({ success: true, data: { id: 'contributor_1' } });
		mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({ success: true, data: 'cs_one_time' });
		mockUpsertFromStripeEvent.mockResolvedValueOnce({
			success: false,
			error: 'Stripe payment event already exists',
			status: 409,
		});

		mockConstructStripeWebhookEvent.mockReturnValue({
			success: true,
			data: { type: 'charge.updated', data: { object: staleCharge } },
		});
		mockRetrieveStripeCharge
			.mockResolvedValueOnce({ success: true, data: staleCharge })
			.mockResolvedValueOnce({ success: true, data: freshCharge });

		expect(await handleWebhookEvent('body', 'signature', 'whsec_test')).toEqual(written);
		expect(mockRetrieveStripeCharge).toHaveBeenCalledTimes(2);
		expect(mockUpsertFromStripeEvent).toHaveBeenCalledTimes(2);
		expect(mockUpsertFromStripeEvent.mock.calls[0][1]).toMatchObject({ status: 'pending', feesChf: 0 });
		expect(mockUpsertFromStripeEvent.mock.calls[1][1]).toMatchObject({
			status: 'succeeded',
			amountChf: 50,
			feesChf: 1.75,
			contributorId: 'contributor_1',
			campaignId: 'campaign_1',
		});
		expect(mockUpsertFromStripeEvent.mock.calls[1][2].metadata).toEqual({
			chargeId: 'ch_one_time',
			customerId: 'cus_1',
			paymentIntentId: 'pi_one_time',
			balanceTransactionId: 'txn_1',
			checkoutSessionId: 'cs_one_time',
		});
	});

	describe('donor welcome series', () => {
		const storedContribution = (status: 'succeeded' | 'pending', createdAt: Date) => ({
			success: true as const,
			data: {
				id: 'contribution_1',
				amount: 50,
				currency: 'CHF' as const,
				amountChf: 50,
				feesChf: 0,
				status,
				sourceType: 'individual' as const,
				contributorId: 'contributor_1',
				campaignId: 'campaign_1',
				createdAt,
				updatedAt: null,
			},
		});

		beforeEach(() => {
			mockResolveStripeCheckoutSessionIdForCharge.mockResolvedValue({ success: true, data: null });
			mockEnrollFirstTimeDonor.mockResolvedValue({ success: true, data: { scheduled: 4 } });
		});

		test('is planned after a charge that just succeeded', async () => {
			const paidAt = new Date(Date.now() - 60 * 1000);
			mockUpsertFromStripeEvent.mockResolvedValue(storedContribution('succeeded', paidAt));

			expect(await handleChargeSucceeded(oneTimeCharge)).toEqual(written);
			expect(mockEnrollFirstTimeDonor).toHaveBeenCalledWith(
				{ id: 'contributor_1' },
				expect.objectContaining({ id: 'contribution_1', createdAt: paidAt }),
			);
		});

		test('is not planned while the charge is pending', async () => {
			mockUpsertFromStripeEvent.mockResolvedValue(storedContribution('pending', new Date()));

			expect(await handleChargeSucceeded(oneTimeCharge)).toEqual(written);
			expect(mockEnrollFirstTimeDonor).not.toHaveBeenCalled();
		});

		test('is not planned for an event on a charge older than two weeks', async () => {
			const paidAt = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
			mockUpsertFromStripeEvent.mockResolvedValue(storedContribution('succeeded', paidAt));

			expect(await handleChargeSucceeded(oneTimeCharge)).toEqual(written);
			expect(mockEnrollFirstTimeDonor).not.toHaveBeenCalled();
		});

		test('does not fail the webhook when it cannot be planned', async () => {
			const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockUpsertFromStripeEvent.mockResolvedValue(storedContribution('succeeded', new Date()));
			mockEnrollFirstTimeDonor.mockResolvedValue({ success: false, error: 'Could not enroll in sequence' });

			expect(await handleChargeSucceeded(oneTimeCharge)).toEqual(written);
			expect(consoleError).toHaveBeenCalledWith('Could not plan the donor welcome series', {
				contributionId: 'contribution_1',
				error: 'Could not enroll in sequence',
			});
			consoleError.mockRestore();
		});
	});
});
