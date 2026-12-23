import { CountryCode } from '@/generated/prisma/enums';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { Client } from '@sendgrid/client';

type NewsletterLanguage = 'de' | 'en' | 'fr' | 'it';

export type SendgridNewsletterContact = {
	email: string;
	status: 'subscribed' | 'unsubscribed';
};

export type SendgridNewsletterUpsertInput = {
	firstname?: string;
	lastname?: string;
	email: string;
	language: NewsletterLanguage;
	country?: CountryCode;
	status: 'subscribed' | 'unsubscribed';
	isContributor?: boolean;
	campaignId?: string;
};

export const searchSendgridNewsletterContact = async (email: string): Promise<Result<SendgridNewsletterContact | null>> => {
	const configResult = getSendgridConfig();
	if (!configResult.success) {
		return resultFail(configResult.error);
	}

	try {
		const contact = await findContact(configResult.data, email);

		return resultOk(contact ? { email: contact.email, status: contact.status } : null);
	} catch (error) {
		console.error('Could not get SendGrid newsletter contact', { email, error });

		return resultFail('Could not get newsletter subscription');
	}
};

export const upsertSendgridNewsletterSubscription = async (
	input: SendgridNewsletterUpsertInput,
): Promise<Result<{ isNewContact: boolean }>> => {
	const configResult = getSendgridConfig();
	if (!configResult.success) {
		return resultFail(configResult.error);
	}

	try {
		const contact = await findContact(configResult.data, input.email);
		if (!contact) {
			await addContact(configResult.data, input);
		} else if (input.campaignId) {
			const campaignIds =
				contact.campaignNews
					?.split(',')
					.map((id) => id.trim())
					.filter(Boolean) ?? [];
			if (!campaignIds.includes(input.campaignId)) {
				await updateCampaignNews(configResult.data, input.email, [...campaignIds, input.campaignId].join(','));
			}
		}

		if (input.status === 'subscribed') {
			await removeSuppression(configResult.data.client, input.email, configResult.data.suppressionListId);
		}
		if (input.status === 'unsubscribed') {
			await addSuppression(configResult.data.client, input.email, configResult.data.suppressionListId);
		}

		return resultOk({ isNewContact: !contact });
	} catch (error) {
		console.error('Could not update SendGrid newsletter subscription', { email: input.email, error });

		return resultFail('Could not update newsletter subscription');
	}
};

export const isSendgridGroupSuppressed = async (email: string, groupId: number): Promise<Result<boolean>> => {
	const configResult = getSendgridConfig();
	if (!configResult.success) {
		return resultFail(configResult.error);
	}

	try {
		return resultOk(await isSuppressed(configResult.data.client, email, groupId));
	} catch (error) {
		console.error('Could not get SendGrid suppressions', { email, groupId, error });

		return resultFail('Could not get unsubscribe status');
	}
};

// One request answers for every group, so a page that shows several groups asks once.
export const getSendgridSuppressedGroupIds = async (email: string): Promise<Result<number[]>> => {
	const configResult = getSendgridConfig();
	if (!configResult.success) {
		return resultFail(configResult.error);
	}

	try {
		return resultOk(await findSuppressedGroupIds(configResult.data.client, email));
	} catch (error) {
		console.error('Could not get SendGrid suppressions', { email, error });

		return resultFail('Could not get unsubscribe status');
	}
};

export const setSendgridGroupSuppression = async (
	email: string,
	groupId: number,
	suppressed: boolean,
): Promise<Result<void>> => {
	const configResult = getSendgridConfig();
	if (!configResult.success) {
		return resultFail(configResult.error);
	}

	try {
		if (suppressed) {
			await addSuppression(configResult.data.client, email, groupId);
		} else {
			await removeSuppression(configResult.data.client, email, groupId);
		}

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not update SendGrid suppression', { email, groupId, suppressed, error });

		return resultFail('Could not update unsubscribe status');
	}
};

type SendgridConfig = {
	client: Client;
	listId: string;
	suppressionListId: number;
};

type SendgridContact = SendgridNewsletterContact & {
	campaignNews: string | null;
};

const getSendgridConfig = (): Result<SendgridConfig> => {
	const apiKey = process.env.SENDGRID_API_KEY?.trim();
	const listId = process.env.SENDGRID_LIST_ID?.trim();
	const suppressionListIdRaw = process.env.SENDGRID_SUPPRESSION_LIST_ID?.trim();
	if (!apiKey || !listId || !suppressionListIdRaw) {
		return resultFail('Missing required Sendgrid environment variables');
	}

	const suppressionListId = Number.parseInt(suppressionListIdRaw, 10);
	if (!Number.isFinite(suppressionListId)) {
		return resultFail('SENDGRID_SUPPRESSION_LIST_ID must be a valid number');
	}

	const client = new Client();
	client.setApiKey(apiKey);

	return resultOk({ client, listId, suppressionListId });
};

const findContact = async (config: SendgridConfig, email: string): Promise<SendgridContact | null> => {
	try {
		const response = await config.client.request({
			method: 'POST',
			url: '/v3/marketing/contacts/search/emails',
			body: { emails: [email] },
		});
		const contact = readSearchContact(getRequestBody(response), email);
		if (!contact) {
			return null;
		}

		const suppressed = await isSuppressed(config.client, email, config.suppressionListId);

		return {
			email: contact.email,
			status: suppressed ? 'unsubscribed' : 'subscribed',
			campaignNews: contact.campaignNews,
		};
	} catch (error) {
		if (isSendgridNotFoundError(error)) {
			return null;
		}

		throw error;
	}
};

const addContact = async (config: SendgridConfig, input: SendgridNewsletterUpsertInput) => {
	await config.client.request({
		method: 'PUT',
		url: '/v3/marketing/contacts',
		body: {
			list_ids: [config.listId],
			contacts: [
				{
					email: input.email,
					first_name: input.firstname,
					last_name: input.lastname,
					country: input.country,
					custom_fields: {
						language: input.language,
						contributor: input.isContributor ? 'yes' : 'no',
						...(input.campaignId ? { campaign_news: input.campaignId } : {}),
					},
				},
			],
		},
	});
};

const updateCampaignNews = async (config: SendgridConfig, email: string, campaignNews: string) => {
	await config.client.request({
		method: 'PUT',
		url: '/v3/marketing/contacts',
		body: {
			contacts: [{ email, custom_fields: { campaign_news: campaignNews } }],
		},
	});
};

const findSuppressedGroupIds = async (client: Client, email: string): Promise<number[]> => {
	const response = await client.request({
		method: 'GET',
		url: `/v3/asm/suppressions/${encodeURIComponent(email)}`,
	});

	return readSuppressions(getRequestBody(response))
		.filter((suppression) => suppression.suppressed)
		.map((suppression) => suppression.id);
};

const isSuppressed = async (client: Client, email: string, groupId: number): Promise<boolean> =>
	(await findSuppressedGroupIds(client, email)).includes(groupId);

const removeSuppression = async (client: Client, email: string, groupId: number) => {
	await client.request({
		method: 'DELETE',
		url: `/v3/asm/groups/${groupId}/suppressions/${encodeURIComponent(email)}`,
	});
};

const addSuppression = async (client: Client, email: string, groupId: number) => {
	await client.request({
		method: 'POST',
		url: `/v3/asm/groups/${groupId}/suppressions`,
		body: { recipient_emails: [email] },
	});
};

const getRequestBody = (response: unknown): unknown => {
	if (!Array.isArray(response)) {
		return undefined;
	}

	return response[1];
};

const readSearchContact = (body: unknown, email: string): { email: string; campaignNews: string | null } | null => {
	if (!isRecord(body) || !isRecord(body.result)) {
		return null;
	}

	const entry = body.result[email];
	if (!isRecord(entry) || !isRecord(entry.contact) || typeof entry.contact.email !== 'string') {
		return null;
	}
	const customFields = isRecord(entry.contact.custom_fields) ? entry.contact.custom_fields : undefined;
	const campaignNews = typeof customFields?.campaign_news === 'string' ? customFields.campaign_news : null;

	return { email: entry.contact.email, campaignNews };
};

const readSuppressions = (body: unknown): { id: number; suppressed: boolean }[] => {
	if (!isRecord(body) || !Array.isArray(body.suppressions)) {
		return [];
	}

	return body.suppressions.flatMap((value) => {
		if (!isRecord(value) || typeof value.id !== 'number' || typeof value.suppressed !== 'boolean') {
			return [];
		}

		return [{ id: value.id, suppressed: value.suppressed }];
	});
};

const isSendgridNotFoundError = (error: unknown): boolean => isRecord(error) && error.code === 404;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
