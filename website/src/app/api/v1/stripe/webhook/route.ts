import { sendSlackAlert } from '@/lib/utils/slack-alert';
import { CAMPAIGN_CACHE_TAG } from '@/modules/campaigns/campaign.types';
import { handleWebhookEvent } from '@/modules/stripe-payments/stripe-payment.service';
import { revalidateTag } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';

export const POST = async (request: NextRequest) => {
	try {
		const signature = request.headers.get('stripe-signature');
		if (!signature) {
			return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
		}

		const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
		if (!webhookSecret) {
			sendSlackAlert('Missing Stripe webhook secret configuration');

			return NextResponse.json({ error: 'Missing webhook secret configuration' }, { status: 500 });
		}

		const body = await request.text();
		const result = await handleWebhookEvent(body, signature, webhookSecret);

		if (!result.success) {
			return NextResponse.json({ error: result.error }, { status: result.status ?? 500 });
		}
		// Campaign pages show the amount raised; donors expect to see their donation there right away.
		// `expire: 0` for the same reason as in the Storyblok webhook (api/revalidate).
		if (result.data.contributionId) {
			revalidateTag(CAMPAIGN_CACHE_TAG, { expire: 0 });
		}

		return NextResponse.json({ received: true });
	} catch (error) {
		sendSlackAlert('Stripe webhook error', { error });

		return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
	}
};
