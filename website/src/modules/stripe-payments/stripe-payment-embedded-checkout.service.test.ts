import { createStripeCheckoutSession } from '@/integrations/stripe/stripe.integration';
import { createEmbeddedCheckoutSession } from './stripe-payment.service';
import type { DonationWizardAmountContext, StripeEmbeddedCheckoutSessionInput } from './stripe-payment.types';

jest.mock('@/integrations/stripe/stripe.integration', () => ({
	createStripeCheckoutSession: jest.fn(),
}));

jest.mock('./stripe-payment.repository', () => ({}));

jest.mock('@/modules/subscriptions/subscription.service', () => ({}));

jest.mock('@/modules/campaigns/campaign.service', () => ({
	getCampaignById: jest.fn(),
}));

jest.mock('@/modules/contributors/contributor.service', () => ({}));

jest.mock('@/modules/contributions/contribution.service', () => ({}));

jest.mock('@/modules/mail/mail-sequences.service', () => ({}));

jest.mock('@/modules/program-access/program-access.service', () => ({}));

jest.mock('@/modules/users/user.service', () => ({}));

const mockCreateStripeCheckoutSession = jest.mocked(createStripeCheckoutSession);

const wizardContext: DonationWizardAmountContext = {
	monthlyIncome: 5000,
	selectedAmount: null,
	customAmount: null,
	cadence: 'monthly',
	selectedTier: '1x',
	paymentMethod: 'online',
	chargeMonthlyHalfOfOneTimeAmount: false,
	coverTransactionCosts: false,
	oneTimePlanChoice: 'one-time',
	returnsToOneTimePlanStep: false,
};

const createSession = async (input: Partial<StripeEmbeddedCheckoutSessionInput>) => {
	const result = await createEmbeddedCheckoutSession({ wizardContext, stripeCustomerId: null, ...input });

	return { result, stripeInput: mockCreateStripeCheckoutSession.mock.calls[0][0] };
};

describe('createEmbeddedCheckoutSession', () => {
	const env = process.env;

	beforeEach(() => {
		jest.clearAllMocks();
		process.env = {
			...env,
			NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_test_123',
			STRIPE_PRODUCT_RECURRING: 'prod_recurring',
			STRIPE_PRODUCT_ONETIME: 'prod_onetime',
		};
		mockCreateStripeCheckoutSession.mockResolvedValue({
			success: true,
			data: { id: 'cs_1', clientSecret: 'secret_1', url: null },
		});
	});

	afterAll(() => {
		process.env = env;
	});

	test.each([
		[{}, 'donation-wizard'],
		[{ uiMode: 'embedded_page' }, 'donation-wizard'],
		[{ uiMode: 'elements' }, 'donation-bar'],
		[{ uiMode: 'elements', source: 'donation-form-wallet' }, 'donation-form-wallet'],
		// Only the wallet buttons can name themselves
		[{ uiMode: 'embedded_page', source: 'donation-form-wallet' }, 'donation-wizard'],
	] satisfies [Partial<StripeEmbeddedCheckoutSessionInput>, string][])(
		'stores where the donor paid: %j is %s',
		async (input, source) => {
			const { result, stripeInput } = await createSession(input);

			expect(result).toEqual({
				success: true,
				data: { clientSecret: 'secret_1', sessionId: 'cs_1', publishableKey: 'pk_test_123' },
			});
			expect(stripeInput.metadata?.source).toBe(source);
		},
	);

	test('stores uncovered transaction costs as false, on the session and on the subscription', async () => {
		const { stripeInput } = await createSession({ uiMode: 'elements', source: 'donation-form-wallet' });

		expect(stripeInput).toMatchObject({
			mode: 'subscription',
			uiMode: 'elements',
			unitAmount: 5000,
			metadata: { source: 'donation-form-wallet', coverTransactionCosts: 'false' },
			subscriptionMetadata: { coverTransactionCosts: 'false' },
		});
	});
});
