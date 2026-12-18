import { resultFail, resultOk, type Result } from '@/lib/result';
import sgMail from '@sendgrid/mail';

export type SendgridMailInput = {
	to: string;
	from: string;
	fromName?: string;
	subject: string;
	text: string;
	html?: string;
	categories: string[];
	customArgs: Record<string, string>;
	unsubscribeGroupId?: number;
	// With click tracking SendGrid rewrites every link and keeps the original, which a one-time link must not allow.
	clickTracking?: false;
};

export const sendSendgridEmail = async (input: SendgridMailInput): Promise<Result<{ messageId: string | null }>> => {
	const apiKey = process.env.SENDGRID_API_KEY?.trim();
	if (!apiKey) {
		return resultFail('SendGrid is not configured');
	}

	try {
		sgMail.setApiKey(apiKey);
		const from = input.fromName ? { email: input.from, name: input.fromName } : input.from;
		const tracking = {
			categories: input.categories,
			customArgs: input.customArgs,
			...(input.unsubscribeGroupId ? { asm: { groupId: input.unsubscribeGroupId } } : {}),
			...(input.clickTracking === false
				? { trackingSettings: { clickTracking: { enable: false, enableText: false } } }
				: {}),
		};
		const [response] = await sgMail.send({
			to: input.to,
			from,
			subject: input.subject,
			text: input.text,
			...(input.html ? { html: input.html } : {}),
			...tracking,
		});

		return resultOk({ messageId: readMessageId(response?.headers) });
	} catch (error) {
		console.error('Could not send SendGrid email', { error });

		return resultFail('Could not send email');
	}
};

const readMessageId = (headers: unknown): string | null => {
	if (typeof headers !== 'object' || headers === null || !('x-message-id' in headers)) {
		return null;
	}

	return typeof headers['x-message-id'] === 'string' ? headers['x-message-id'] : null;
};
