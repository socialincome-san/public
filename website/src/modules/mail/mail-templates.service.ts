import { renderDonorWelcome1 } from '@/emails/donor-welcome-1';
import { renderDonorWelcome2 } from '@/emails/donor-welcome-2';
import { renderDonorWelcome3 } from '@/emails/donor-welcome-3';
import { renderDonorWelcome4 } from '@/emails/donor-welcome-4';
import { renderNewsletterWelcome1 } from '@/emails/newsletter-welcome-1';
import { renderNewsletterWelcome2 } from '@/emails/newsletter-welcome-2';
import { renderNewsletterWelcome3 } from '@/emails/newsletter-welcome-3';
import { renderNewsletterWelcome4 } from '@/emails/newsletter-welcome-4';
import { campaignSubmissionConfig } from '@/lib/campaign-submission';
import { loadMessages } from '@/lib/i18n/messages';
import { defaultCurrency, defaultLanguage } from '@/lib/i18n/utils';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { getWebsitePublicPath } from '@/lib/storyblok/storyblok-paths';
import { TRAILING_SLASHES_REGEX } from '@/lib/utils/regex';
import { createMonthlySummaryEmail } from '@/modules/monthly-summaries/monthly-summary-email.service';
import type {
	CampaignCreatedEmailData,
	CampaignEditedEmailData,
	EmailLanguage,
	NotificationContent,
	RenderedEmail,
} from './mail.types';

// Staff emails are English only and ignore the language.
export const renderNotification = async (
	content: NotificationContent,
	language: EmailLanguage,
	purpose: 'send' | 'preview',
): Promise<Result<RenderedEmail>> => {
	switch (content.type) {
		case 'monthly-summary': {
			const result = createMonthlySummaryEmail(content.data);
			// Only the preview may fall back to the text: a missing template in production must not go unnoticed.
			if (purpose === 'send' && result.success && !result.data.template) {
				return resultFail('Missing monthly summary SendGrid template');
			}

			return result;
		}
		case 'campaign-created':
			return resultOk(renderCampaignCreated(content.data));
		case 'campaign-edited':
			return resultOk(renderCampaignEdited(content.data));
		case 'newsletter-welcome-1':
		case 'newsletter-welcome-2':
		case 'newsletter-welcome-3':
		case 'newsletter-welcome-4':
		case 'donor-welcome-1':
		case 'donor-welcome-2':
		case 'donor-welcome-3':
		case 'donor-welcome-4':
			try {
				const messages = await loadMessages(language);
				const email = await welcomeRenderers[content.type]({
					language,
					messages,
					firstName: content.data.firstName,
					unsubscribe: purpose === 'send' ? sendgridUnsubscribeMarkers : { preferencesUrl: '#', unsubscribeUrl: '#' },
				});

				return resultOk(
					purpose === 'send'
						? { ...email, html: withSendgridUnsubscribeLinks(email.html), text: withSendgridUnsubscribeLinks(email.text) }
						: email,
				);
			} catch (error) {
				console.error('Could not render email', { type: content.type, language, error });

				return resultFail('Could not render email');
			}
	}
};

const welcomeRenderers = {
	'newsletter-welcome-1': renderNewsletterWelcome1,
	'newsletter-welcome-2': renderNewsletterWelcome2,
	'newsletter-welcome-3': renderNewsletterWelcome3,
	'newsletter-welcome-4': renderNewsletterWelcome4,
	'donor-welcome-1': renderDonorWelcome1,
	'donor-welcome-2': renderDonorWelcome2,
	'donor-welcome-3': renderDonorWelcome3,
	'donor-welcome-4': renderDonorWelcome4,
};

// React escapes < and > in href, so the templates render these markers and
// the SendGrid substitution tags replace them in the finished email.
const sendgridUnsubscribeMarkers = {
	preferencesUrl: 'https://unsubscribe.invalid/preferences',
	unsubscribeUrl: 'https://unsubscribe.invalid/group',
};

const withSendgridUnsubscribeLinks = (content: string) =>
	content
		.replaceAll(sendgridUnsubscribeMarkers.preferencesUrl, '<%asm_preferences_raw_url%>')
		.replaceAll(sendgridUnsubscribeMarkers.unsubscribeUrl, '<%asm_group_unsubscribe_raw_url%>');

const renderCampaignCreated = (campaign: CampaignCreatedEmailData): RenderedEmail => ({
	subject: `Campaign created: ${campaign.title}`,
	text: `Hi,

${campaign.creatorName} created the campaign "${campaign.title}". The campaign page is live. ${campaign.public ? 'It appears in the public campaign list once it is approved in Storyblok.' : 'It is private and will not be listed.'}

Goal: ${campaign.goal === null ? 'none' : `${campaign.currency} ${campaign.goal}`}
Ends: ${campaign.endDate.toISOString().slice(0, 10)}
${campaign.hasAccount ? '' : 'The creator has no account yet; the campaign is linked once they sign in.\n'}
${formatCampaignLinks(campaign)}`,
});

const renderCampaignEdited = (campaign: CampaignEditedEmailData): RenderedEmail => ({
	subject: `Campaign edited: ${campaign.title}`,
	text: `Hi,

${campaign.editorName} edited the campaign "${campaign.title}". The changes are live.

Changed: ${campaign.changedFields.join(', ')}
${campaign.hadUnpublishedChanges ? '\nThe story had unpublished changes in Storyblok, which are now published too.\n' : ''}
${formatCampaignLinks(campaign)}`,
});

const formatCampaignLinks = (campaign: { slug: string; storyId: number }) => {
	const baseUrl = process.env.BASE_URL?.replace(TRAILING_SLASHES_REGEX, '') ?? '';
	const campaignUrl = `${baseUrl}${getWebsitePublicPath(defaultLanguage, defaultCurrency, `campaigns/${campaign.slug}`)}`;
	const storyblokUrl = `https://app.storyblok.com/#/me/spaces/${campaignSubmissionConfig.storyblokSpaceId}/stories/0/0/${campaign.storyId}`;

	return `Campaign: ${campaignUrl}
Storyblok: ${storyblokUrl}
`;
};
