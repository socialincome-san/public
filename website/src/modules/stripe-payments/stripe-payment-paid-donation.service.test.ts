import { retrieveStripeCheckoutSession } from '@/integrations/stripe/stripe.integration';
import { hasSucceededContributionsBefore } from '@/modules/contributions/contribution.service';
import { findContributorByStripeCustomerOrEmail } from '@/modules/contributors/contributor.service';
import type { ContributorWithContact } from '@/modules/contributors/contributor.types';
import { getPaidCheckoutDonation } from './stripe-payment.service';

jest.mock('@/integrations/stripe/stripe.integration', () => ({
	resolveStripeResourceId: (value: string | { id: string } | null | undefined) =>
		typeof value === 'string' ? value : (value?.id ?? null),
	retrieveStripeCheckoutSession: jest.fn(),
}));

jest.mock('./stripe-payment.repository', () => ({}));

jest.mock('@/modules/subscriptions/subscription.service', () => ({}));

jest.mock('@/modules/campaigns/campaign.service', () => ({}));

jest.mock('@/modules/contributors/contributor.service', () => ({
	findContributorByStripeCustomerOrEmail: jest.fn(),
}));

jest.mock('@/modules/contributions/contribution.service', () => ({
	hasSucceededContributionsBefore: jest.fn(),
}));

jest.mock('@/modules/mail/mail-sequences.service', () => ({}));

jest.mock('@/modules/program-access/program-access.service', () => ({}));

jest.mock('@/modules/users/user.service', () => ({}));

const mockRetrieveStripeCheckoutSession: jest.Mock = jest.mocked(retrieveStripeCheckoutSession);
const mockFindContributor = jest.mocked(findContributorByStripeCustomerOrEmail);
const mockHasSucceededContributionsBefore = jest.mocked(hasSucceededContributionsBefore);

const sessionCreated = 1_760_947_200;

const paidSession = {
	id: 'cs_123',
	ui_mode: 'embedded_page',
	status: 'complete',
	payment_status: 'paid',
	amount_total: 5000,
	currency: 'chf',
	mode: 'payment',
	created: sessionCreated,
	customer: 'cus_123',
	customer_details: { email: 'donor@example.org' },
};

const contributor: ContributorWithContact = {
	id: 'contributor-1',
	legacyFirestoreId: null,
	accountId: 'account-1',
	contactId: 'contact-1',
	referral: 'other',
	needsOnboarding: false,
	paymentReferenceId: null,
	stripeCustomerId: 'cus_123',
	createdAt: new Date('2025-01-01T00:00:00.000Z'),
	updatedAt: null,
	contact: {
		id: 'contact-1',
		firstName: 'Ada',
		lastName: 'Lovelace',
		callingName: null,
		email: 'donor@example.org',
		gender: null,
		language: null,
		dateOfBirth: null,
		profession: null,
		phoneId: null,
		addressId: null,
		isInstitution: false,
		createdAt: new Date('2025-01-01T00:00:00.000Z'),
		updatedAt: null,
		address: null,
	},
};

const getDonorStatus = async () => {
	const result = await getPaidCheckoutDonation('cs_123');
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data.donorStatus;
};

describe('getPaidCheckoutDonation donor status', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockRetrieveStripeCheckoutSession.mockResolvedValue({ success: true, data: paidSession });
	});

	it('is new when the account has no contributor yet', async () => {
		mockFindContributor.mockResolvedValue({ success: true, data: null });

		expect(await getDonorStatus()).toBe('new');
		expect(mockFindContributor).toHaveBeenCalledWith('cus_123', 'donor@example.org');
		expect(mockHasSucceededContributionsBefore).not.toHaveBeenCalled();
	});

	it('is returning when the contributor had successful contributions before this checkout started', async () => {
		mockFindContributor.mockResolvedValue({ success: true, data: contributor });
		mockHasSucceededContributionsBefore.mockResolvedValue({ success: true, data: true });

		expect(await getDonorStatus()).toBe('returning');
		expect(mockHasSucceededContributionsBefore).toHaveBeenCalledWith('contributor-1', new Date(sessionCreated * 1000));
	});

	it('is new when the contributor had no earlier successful contributions', async () => {
		mockFindContributor.mockResolvedValue({ success: true, data: contributor });
		mockHasSucceededContributionsBefore.mockResolvedValue({ success: true, data: false });

		expect(await getDonorStatus()).toBe('new');
	});

	it('still returns the paid donation, without a donor status, when the lookup fails', async () => {
		mockFindContributor.mockResolvedValue({ success: false, error: 'Could not find contributor' });

		expect(await getPaidCheckoutDonation('cs_123')).toEqual({
			success: true,
			data: {
				checkoutSessionId: 'cs_123',
				amount: 50,
				currency: 'CHF',
				recurring: false,
				paymentMethodType: undefined,
				donorStatus: undefined,
			},
		});
	});
});

describe('getPaidCheckoutDonation payment method type', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockFindContributor.mockResolvedValue({ success: true, data: null });
	});

	const getPaymentMethodType = async (session: object) => {
		mockRetrieveStripeCheckoutSession.mockResolvedValue({ success: true, data: { ...paidSession, ...session } });
		const result = await getPaidCheckoutDonation('cs_123');
		if (!result.success) {
			throw new Error(result.error);
		}

		return result.data.paymentMethodType;
	};

	it('reads the type from the PaymentIntent of a one-time donation', async () => {
		expect(await getPaymentMethodType({ payment_intent: { payment_method: { type: 'twint' } } })).toBe('twint');
		expect(mockRetrieveStripeCheckoutSession).toHaveBeenCalledWith('cs_123', [
			'payment_intent.payment_method',
			'subscription.default_payment_method',
		]);
	});

	it('reads the type from the subscription of a recurring donation', async () => {
		const session = {
			mode: 'subscription',
			payment_intent: null,
			subscription: { default_payment_method: { type: 'card', card: { wallet: null } } },
		};

		expect(await getPaymentMethodType(session)).toBe('card');
	});

	it('reports the wallet of a card paid with Apple Pay or Google Pay', async () => {
		const withWallet = (type: string) => ({
			payment_intent: { payment_method: { type: 'card', card: { wallet: { type } } } },
		});

		expect(await getPaymentMethodType(withWallet('apple_pay'))).toBe('apple_pay');
		expect(await getPaymentMethodType(withWallet('google_pay'))).toBe('google_pay');
		expect(await getPaymentMethodType(withWallet('link'))).toBe('card');
	});

	it('is undefined when Stripe returns no payment method', async () => {
		expect(await getPaymentMethodType({ payment_intent: 'pi_123' })).toBeUndefined();
	});
});

describe('getPaidCheckoutDonation session type', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockFindContributor.mockResolvedValue({ success: true, data: null });
	});

	it('accepts sessions from the donation bar', async () => {
		mockRetrieveStripeCheckoutSession.mockResolvedValue({ success: true, data: { ...paidSession, ui_mode: 'elements' } });

		expect((await getPaidCheckoutDonation('cs_123')).success).toBe(true);
	});

	it('rejects hosted checkout sessions', async () => {
		mockRetrieveStripeCheckoutSession.mockResolvedValue({ success: true, data: { ...paidSession, ui_mode: 'hosted_page' } });

		expect(await getPaidCheckoutDonation('cs_123')).toEqual({ success: false, error: 'Invalid checkout session type' });
	});
});
