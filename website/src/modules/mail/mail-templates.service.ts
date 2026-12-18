import { renderCampaignCreated, renderCampaignEdited } from '@/emails/campaign-notification';
import { renderDonorWelcome1 } from '@/emails/donor-welcome-1';
import { renderDonorWelcome2 } from '@/emails/donor-welcome-2';
import { renderDonorWelcome3 } from '@/emails/donor-welcome-3';
import { renderDonorWelcome4 } from '@/emails/donor-welcome-4';
import { renderLoginLink } from '@/emails/login-link';
import { renderMonthlySummary } from '@/emails/monthly-summary';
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
import type { EmailLanguage, NotificationContent, RenderedEmail } from './mail.types';

// Staff emails are English only and ignore the language.
export const renderNotification = async (
	content: NotificationContent,
	language: EmailLanguage,
	purpose: 'send' | 'preview',
): Promise<Result<RenderedEmail>> => {
	try {
		return resultOk(await renderContent(content, language, purpose));
	} catch (error) {
		console.error('Could not render email', { type: content.type, language, error });

		return resultFail('Could not render email');
	}
};

const renderContent = async (
	content: NotificationContent,
	language: EmailLanguage,
	purpose: 'send' | 'preview',
): Promise<RenderedEmail> => {
	switch (content.type) {
		case 'monthly-summary':
			return renderMonthlySummary(content.data);
		case 'campaign-created':
			return renderCampaignCreated(content.data, campaignLinks(content.data));
		case 'campaign-edited':
			return renderCampaignEdited(content.data, campaignLinks(content.data));
		case 'magic-login-link': {
			const messages = await loadMessages(language);
			const email = await renderLoginLink({ language, messages, loginUrl: content.data.loginUrl });
			const logged = await renderLoginLink({ language, messages, loginUrl: redactedLoginUrl });

			return { ...email, logged: { text: logged.text, html: logged.html } };
		}
		case 'newsletter-welcome-1':
		case 'newsletter-welcome-2':
		case 'newsletter-welcome-3':
		case 'newsletter-welcome-4':
		case 'donor-welcome-1':
		case 'donor-welcome-2':
		case 'donor-welcome-3':
		case 'donor-welcome-4': {
			const messages = await loadMessages(language);
			const email = await welcomeRenderers[content.type]({
				language,
				messages,
				firstName: content.data.firstName,
				unsubscribe: purpose === 'send' ? sendgridUnsubscribeMarkers : { preferencesUrl: '#', unsubscribeUrl: '#' },
			});

			return purpose === 'send'
				? { ...email, html: withSendgridUnsubscribeLinks(email.html), text: withSendgridUnsubscribeLinks(email.text) }
				: email;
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

// Stands in for the one-time link in the copy the log keeps.
const redactedLoginUrl = 'https://login-link.invalid/redacted';

const campaignLinks = (campaign: { slug: string; storyId: number }) => {
	const baseUrl = process.env.BASE_URL?.replace(TRAILING_SLASHES_REGEX, '') ?? '';

	return {
		campaignUrl: `${baseUrl}${getWebsitePublicPath(defaultLanguage, defaultCurrency, `campaigns/${campaign.slug}`)}`,
		storyblokUrl: `https://app.storyblok.com/#/me/spaces/${campaignSubmissionConfig.storyblokSpaceId}/stories/0/0/${campaign.storyId}`,
	};
};
