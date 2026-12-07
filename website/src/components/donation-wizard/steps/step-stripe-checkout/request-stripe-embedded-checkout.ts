import { createStripeEmbeddedCheckoutAction } from '@/modules/stripe-payments/stripe-payment.actions';
import type { DonationWizardContext } from '../../wizard/donation-wizard-context';
import { buildStripeCheckoutReturnPath, storeStripeCheckoutContext } from './stripe-checkout-return';

type StripeCheckoutSend = {
	(event: { type: 'STRIPE_CHECKOUT_REQUESTED'; requestId: string }): void;
	(event: {
		type: 'STRIPE_CHECKOUT_READY';
		requestId: string;
		clientSecret: string;
		sessionId: string;
		publishableKey: string;
	}): void;
	(event: { type: 'STRIPE_CHECKOUT_ERROR'; requestId: string; message: string }): void;
};

export const requestStripeEmbeddedCheckout = async (context: DonationWizardContext, send: StripeCheckoutSend) => {
	const requestId = crypto.randomUUID();
	send({ type: 'STRIPE_CHECKOUT_REQUESTED', requestId });

	const result = await createStripeEmbeddedCheckoutAction({
		wizardContext: context,
		currency: context.currency,
		returnPath: buildStripeCheckoutReturnPath(),
	});

	if (!result.success) {
		send({ type: 'STRIPE_CHECKOUT_ERROR', requestId, message: result.error });

		return;
	}

	storeStripeCheckoutContext(result.data.sessionId, context);

	send({
		type: 'STRIPE_CHECKOUT_READY',
		requestId,
		clientSecret: result.data.clientSecret,
		sessionId: result.data.sessionId,
		publishableKey: result.data.publishableKey,
	});
};
