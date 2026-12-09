import { resultFail, resultOk, type Result } from '@/lib/result';
import { createPublicKey, verify, type KeyObject } from 'node:crypto';

export type SendgridEventWebhookInput = {
	signature: string;
	timestamp: string;
	rawBody: string;
};

const maxTimestampSkewMs = 10 * 60 * 1000;

export const verifySendgridEventWebhook = (input: SendgridEventWebhookInput): Result<boolean> => {
	const publicKey = process.env.SENDGRID_EVENT_WEBHOOK_PUBLIC_KEY?.trim();
	if (!publicKey) {
		return resultFail('SendGrid event webhook is not configured', 503);
	}

	let key: KeyObject;
	try {
		key = createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' });
	} catch (error) {
		console.error('Invalid SendGrid event webhook public key', { error });

		return resultFail('Invalid SendGrid event webhook public key');
	}

	// A captured request stays validly signed, so only accept recent ones.
	const signedAt = Number(input.timestamp) * 1000;
	if (!Number.isFinite(signedAt) || Math.abs(Date.now() - signedAt) > maxTimestampSkewMs) {
		return resultOk(false);
	}

	try {
		return resultOk(
			verify('sha256', Buffer.from(input.timestamp + input.rawBody), key, Buffer.from(input.signature, 'base64')),
		);
	} catch (error) {
		console.error('Could not verify SendGrid event webhook', { error });

		return resultOk(false);
	}
};
