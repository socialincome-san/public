import { DonationInterval, SubscriptionStatus } from '@/generated/prisma/enums';
import {
	listStripeCheckoutSessionsByPaymentIntent,
	mapStripePriceAmount,
	mapStripeRecurringInterval,
	mapStripeSubscriptionFields,
	mapStripeSubscriptionLifecycle,
	mapStripeSubscriptionPriceFields,
	mapStripeSubscriptionStatus,
	resolveStripeCheckoutSessionIdForCharge,
	resolveStripeResourceId,
	resolveStripeSubscriptionCanceledAt,
	resolveStripeSubscriptionIdFromInvoice,
	retrieveStripeCharge,
	retrieveStripeSubscriptionForCharge,
	shouldSkipStripeSubscriptionStatus,
	type StripeApiCharge,
} from './stripe.integration';

const mockListCheckoutSessions = jest.fn();
const mockRetrieveCharge = jest.fn();
const mockListInvoicePayments = jest.fn();
const mockRetrieveInvoice = jest.fn();
const mockRetrieveSubscription = jest.fn();

jest.mock('stripe', () => ({
	__esModule: true,
	default: jest.fn(() => ({
		charges: { retrieve: mockRetrieveCharge },
		checkout: { sessions: { list: mockListCheckoutSessions } },
		invoicePayments: { list: mockListInvoicePayments },
		invoices: { retrieve: mockRetrieveInvoice },
		subscriptions: { retrieve: mockRetrieveSubscription },
	})),
}));

// Goes through the mocked SDK so the fixture gets the SDK type without a cast.
const loadCharge = async (fields: Record<string, unknown>): Promise<StripeApiCharge> => {
	mockRetrieveCharge.mockResolvedValueOnce(fields);
	const result = await retrieveStripeCharge('ch_fixture');
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

describe('resolveStripeResourceId', () => {
	test('returns string ids, object ids, and null', () => {
		expect(resolveStripeResourceId('cus_1')).toBe('cus_1');
		expect(resolveStripeResourceId({ id: 'cus_2' })).toBe('cus_2');
		expect(resolveStripeResourceId(null)).toBe(null);
		expect(resolveStripeResourceId(undefined)).toBe(null);
	});
});

describe('resolveStripeSubscriptionIdFromInvoice', () => {
	test('reads the parent subscription details first', () => {
		expect(
			resolveStripeSubscriptionIdFromInvoice({
				parent: { subscription_details: { subscription: 'sub_parent' } },
			}),
		).toBe('sub_parent');
	});

	test('falls back to the legacy subscription field', () => {
		expect(
			resolveStripeSubscriptionIdFromInvoice({
				subscription: { id: 'sub_legacy' },
			}),
		).toBe('sub_legacy');
	});
});

describe('stripe subscription mapping', () => {
	test('skips incomplete statuses', () => {
		expect(shouldSkipStripeSubscriptionStatus('incomplete')).toBe(true);
		expect(shouldSkipStripeSubscriptionStatus('active')).toBe(false);
	});

	test('maps statuses', () => {
		expect(mapStripeSubscriptionStatus('active')).toBe(SubscriptionStatus.active);
		expect(mapStripeSubscriptionStatus('past_due')).toBe(SubscriptionStatus.active);
		expect(mapStripeSubscriptionStatus('canceled')).toBe(SubscriptionStatus.ended);
		expect(mapStripeSubscriptionStatus('incomplete')).toBeNull();
	});

	test('maps intervals and amounts', () => {
		expect(mapStripeRecurringInterval('month', 1)).toBe(DonationInterval.monthly);
		expect(mapStripeRecurringInterval('month', 3)).toBeNull();
		expect(mapStripeRecurringInterval('year', 1)).toBeNull();
		expect(mapStripeRecurringInterval('week', 1)).toBeNull();
		expect(mapStripePriceAmount(1200)).toBe(12);
		expect(mapStripePriceAmount(null)).toBeNull();
	});

	test('keeps cancel_at_period_end subscriptions active until Stripe cancels them', () => {
		expect(
			mapStripeSubscriptionLifecycle({
				status: 'active',
				canceled_at: null,
			}),
		).toEqual({
			status: SubscriptionStatus.active,
			canceledAt: null,
		});
	});

	test('resolveStripeSubscriptionCanceledAt prefers canceled_at', () => {
		expect(resolveStripeSubscriptionCanceledAt({ canceled_at: 1_700_200_000 })).toEqual(new Date(1_700_200_000 * 1000));
	});

	test('maps canceled without price items', () => {
		expect(
			mapStripeSubscriptionLifecycle({
				status: 'canceled',
				canceled_at: 1_700_000_000,
			}),
		).toEqual({
			status: SubscriptionStatus.ended,
			canceledAt: new Date(1_700_000_000 * 1000),
		});
	});

	test('returns null for incomplete lifecycle', () => {
		expect(mapStripeSubscriptionLifecycle({ status: 'incomplete', canceled_at: null })).toBeNull();
	});

	test('returns null when price is missing', () => {
		expect(mapStripeSubscriptionPriceFields({ items: { data: [] } })).toBeNull();
	});

	test('maps a complete subscription', () => {
		const mapped = mapStripeSubscriptionFields({
			status: 'active',
			canceled_at: null,
			items: {
				data: [
					{
						price: {
							unit_amount: 5000,
							currency: 'chf',
							recurring: { interval: 'month', interval_count: 1 },
						},
					},
				],
			},
		});

		expect(mapped).toEqual({
			amount: 50,
			currency: 'CHF',
			interval: DonationInterval.monthly,
			status: SubscriptionStatus.active,
			canceledAt: null,
		});
	});

	test('returns null for incomplete subscription fields', () => {
		expect(
			mapStripeSubscriptionFields({
				status: 'incomplete',
				canceled_at: null,
				items: { data: [] },
			}),
		).toBeNull();
	});

	test('returns null when status maps but price is missing', () => {
		expect(
			mapStripeSubscriptionFields({
				status: 'canceled',
				canceled_at: 1_700_000_000,
				items: { data: [] },
			}),
		).toBeNull();
	});
});

describe('resolveStripeCheckoutSessionIdForCharge', () => {
	const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
	let charge: StripeApiCharge;
	const listFailure = { success: false, error: 'Could not list Stripe checkout sessions' };

	beforeAll(async () => {
		process.env.STRIPE_SECRET_KEY = 'sk_test_123';
		charge = await loadCharge({ id: 'ch_1', payment_intent: 'pi_1' });
	});

	beforeEach(() => {
		mockListCheckoutSessions.mockReset();
	});

	afterAll(() => {
		consoleError.mockRestore();
	});

	test('returns the session of the payment intent', async () => {
		mockListCheckoutSessions.mockResolvedValueOnce({ data: [{ id: 'cs_one_time', status: 'complete' }] });

		expect(await resolveStripeCheckoutSessionIdForCharge(charge, 'sub_1')).toEqual({ success: true, data: 'cs_one_time' });
		expect(mockListCheckoutSessions).toHaveBeenCalledTimes(1);
		expect(mockListCheckoutSessions).toHaveBeenCalledWith({ payment_intent: 'pi_1' });
	});

	test('falls back to the session that created the subscription', async () => {
		mockListCheckoutSessions
			.mockResolvedValueOnce({ data: [] })
			.mockResolvedValueOnce({ data: [{ id: 'cs_subscription', status: 'complete' }] });

		expect(await resolveStripeCheckoutSessionIdForCharge(charge, 'sub_1')).toEqual({
			success: true,
			data: 'cs_subscription',
		});
		expect(mockListCheckoutSessions).toHaveBeenNthCalledWith(1, { payment_intent: 'pi_1' });
		expect(mockListCheckoutSessions).toHaveBeenNthCalledWith(2, { subscription: 'sub_1' });
	});

	test('returns null when no session matches', async () => {
		mockListCheckoutSessions.mockResolvedValue({ data: [] });

		expect(await resolveStripeCheckoutSessionIdForCharge(charge, 'sub_1')).toEqual({ success: true, data: null });
		expect(await resolveStripeCheckoutSessionIdForCharge(charge, null)).toEqual({ success: true, data: null });
		expect(mockListCheckoutSessions).toHaveBeenCalledTimes(3);
	});

	test('picks the complete session when several match', async () => {
		mockListCheckoutSessions.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({
			data: [
				{ id: 'cs_expired', status: 'expired' },
				{ id: 'cs_complete', status: 'complete' },
			],
		});

		expect(await resolveStripeCheckoutSessionIdForCharge(charge, 'sub_1')).toEqual({ success: true, data: 'cs_complete' });
	});

	test('fails when a Stripe call fails', async () => {
		mockListCheckoutSessions.mockRejectedValueOnce(new Error('Stripe is down'));

		expect(await resolveStripeCheckoutSessionIdForCharge(charge, 'sub_1')).toEqual(listFailure);

		mockListCheckoutSessions.mockResolvedValueOnce({ data: [] }).mockRejectedValueOnce(new Error('Stripe is down'));

		expect(await resolveStripeCheckoutSessionIdForCharge(charge, 'sub_1')).toEqual(listFailure);
	});

	test('does not list the payment intent sessions again when the caller passes them', async () => {
		mockListCheckoutSessions.mockResolvedValueOnce({ data: [{ id: 'cs_listed', status: 'complete' }] });
		const listedResult = await listStripeCheckoutSessionsByPaymentIntent('pi_1');
		if (!listedResult.success) {
			throw new Error(listedResult.error);
		}
		const listed = listedResult.data;
		mockListCheckoutSessions.mockClear();

		expect(await resolveStripeCheckoutSessionIdForCharge(charge, 'sub_1', listed)).toEqual({
			success: true,
			data: 'cs_listed',
		});
		expect(mockListCheckoutSessions).not.toHaveBeenCalled();

		mockListCheckoutSessions.mockResolvedValueOnce({ data: [{ id: 'cs_subscription', status: 'complete' }] });

		expect(await resolveStripeCheckoutSessionIdForCharge(charge, 'sub_1', [])).toEqual({
			success: true,
			data: 'cs_subscription',
		});
		expect(mockListCheckoutSessions).toHaveBeenCalledTimes(1);
		expect(mockListCheckoutSessions).toHaveBeenCalledWith({ subscription: 'sub_1' });
	});
});

describe('retrieveStripeSubscriptionForCharge', () => {
	let consoleError: jest.SpyInstance;
	let charge: StripeApiCharge;
	let legacyCharge: StripeApiCharge;

	beforeAll(async () => {
		process.env.STRIPE_SECRET_KEY = 'sk_test_123';
		consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		charge = await loadCharge({ id: 'ch_1', payment_intent: 'pi_1' });
		// Charges from before the invoice payments API still carry `invoice`, which the SDK type no longer has.
		legacyCharge = await loadCharge({ id: 'ch_2', payment_intent: 'pi_2', invoice: 'in_legacy' });
	});

	beforeEach(() => {
		mockListInvoicePayments.mockReset();
		mockRetrieveInvoice.mockReset();
		mockRetrieveSubscription.mockReset();
	});

	afterAll(() => {
		consoleError.mockRestore();
	});

	test('returns the subscription of the invoice the charge paid', async () => {
		mockListInvoicePayments.mockResolvedValueOnce({
			data: [{ invoice: { id: 'in_1', parent: { subscription_details: { subscription: 'sub_1' } } } }],
		});
		mockRetrieveSubscription.mockResolvedValueOnce({ id: 'sub_1' });

		expect(await retrieveStripeSubscriptionForCharge(charge, { failOnInvoiceLookupError: true })).toEqual({
			success: true,
			data: { id: 'sub_1' },
		});
		expect(mockListInvoicePayments).toHaveBeenCalledWith(
			expect.objectContaining({ payment: { type: 'payment_intent', payment_intent: 'pi_1' } }),
		);
	});

	test('returns null for a charge that paid no invoice', async () => {
		mockListInvoicePayments.mockResolvedValueOnce({ data: [] });

		expect(await retrieveStripeSubscriptionForCharge(charge, { failOnInvoiceLookupError: true })).toEqual({
			success: true,
			data: null,
		});
	});

	test('reads a failed invoice lookup as no subscription by default', async () => {
		mockListInvoicePayments.mockRejectedValueOnce(new Error('Stripe is down'));

		expect(await retrieveStripeSubscriptionForCharge(charge)).toEqual({ success: true, data: null });

		mockRetrieveInvoice.mockRejectedValueOnce(new Error('Stripe is down'));
		mockListInvoicePayments.mockResolvedValueOnce({ data: [] });

		expect(await retrieveStripeSubscriptionForCharge(legacyCharge)).toEqual({ success: true, data: null });
	});

	test('fails on a failed invoice lookup when the caller asks for it', async () => {
		mockListInvoicePayments.mockRejectedValueOnce(new Error('Stripe is down'));

		expect(await retrieveStripeSubscriptionForCharge(charge, { failOnInvoiceLookupError: true })).toEqual({
			success: false,
			error: 'Could not list Stripe invoice payments',
		});

		mockRetrieveInvoice.mockRejectedValueOnce(new Error('Stripe is down'));

		expect(await retrieveStripeSubscriptionForCharge(legacyCharge, { failOnInvoiceLookupError: true })).toEqual({
			success: false,
			error: 'Could not retrieve Stripe invoice',
		});
		expect(mockListInvoicePayments).toHaveBeenCalledTimes(1);
	});
});
