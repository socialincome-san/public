import { resultFail, resultOk, type Result } from '@/lib/result';
import sgMail from '@sendgrid/mail';

type SendgridTemplate = {
	id: string;
	data: Record<string, unknown>;
};

export type SendgridMailInput = {
	to: string;
	from: string;
	fromName?: string;
	subject: string;
	text: string;
	html?: string;
	template?: SendgridTemplate;
	categories: string[];
	customArgs: Record<string, string>;
	// SendGrid suppresses whoever left this group and fills its unsubscribe substitution tags.
	unsubscribeGroupId?: number;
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
		};
		const [response] = await sgMail.send(
			input.template
				? {
						to: input.to,
						from,
						templateId: input.template.id,
						dynamicTemplateData: input.template.data,
						...tracking,
					}
				: {
						to: input.to,
						from,
						subject: input.subject,
						text: input.text,
						...(input.html ? { html: input.html } : {}),
						...tracking,
					},
		);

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
