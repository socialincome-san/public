import { test } from '../../../test';

type DescribeFn = (title: string, callback: () => void) => void;

const isDonationWizardStripeE2eConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY?.trim());

// CI runs @stripe in its own job: the real checkouts would make one shard much slower than the others. Skipped
// tests keep the tag, so that job finds them without a Stripe key too.
const stripe = { tag: '@stripe' };

export const describeDonationWizardStripeE2e: DescribeFn = isDonationWizardStripeE2eConfigured()
	? (title, callback) =>
			test.describe(title, stripe, () => {
				// The default 30s test timeout would cut off the 90s Stripe checkout waits
				test.slow();
				callback();
			})
	: (title, callback) => test.describe.skip(title, stripe, callback);
