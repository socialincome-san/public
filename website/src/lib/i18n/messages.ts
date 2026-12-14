import { type WebsiteLanguage } from '@/lib/i18n/utils';
import addRecipientsFromPool from './locales/en/add-recipients-from-pool.json';
import common from './locales/en/common.json';
import countries from './locales/en/countries.json';
import createProgramWizard from './locales/en/create-program-wizard.json';
import donationCertificate from './locales/en/donation-certificate.json';
import donationWizard from './locales/en/donation-wizard.json';
import emails from './locales/en/emails.json';
import websiteCampaign from './locales/en/website-campaign.json';
import websiteCommon from './locales/en/website-common.json';
import websiteCommunity from './locales/en/website-community.json';
import websiteDonate from './locales/en/website-donate.json';
import websiteFaq from './locales/en/website-faq.json';
import websiteHome from './locales/en/website-home.json';
import websiteImageGallery from './locales/en/website-image-gallery.json';
import websiteJournal from './locales/en/website-journal.json';
import websiteLogin from './locales/en/website-login.json';
import websiteMe from './locales/en/website-me.json';
import websiteNewsletter from './locales/en/website-newsletter.json';
import websiteOpenSource from './locales/en/website-open-source.json';
import websiteSdg from './locales/en/website-sdg.json';
import websiteSurvey from './locales/en/website-survey.json';

const englishMessages = {
	'add-recipients-from-pool': addRecipientsFromPool,
	common,
	countries,
	'create-program-wizard': createProgramWizard,
	'donation-certificate': donationCertificate,
	'donation-wizard': donationWizard,
	emails,
	'website-campaign': websiteCampaign,
	'website-common': websiteCommon,
	'website-community': websiteCommunity,
	'website-donate': websiteDonate,
	'website-faq': websiteFaq,
	'website-home': websiteHome,
	'website-image-gallery': websiteImageGallery,
	'website-journal': websiteJournal,
	'website-login': websiteLogin,
	'website-me': websiteMe,
	'website-newsletter': websiteNewsletter,
	'website-open-source': websiteOpenSource,
	'website-sdg': websiteSdg,
	'website-survey': websiteSurvey,
};

export type Messages = typeof englishMessages;

// Only the namespaces read by `useTranslations` / `useMessages` are sent to the browser.
export const pickClientMessages = (messages: Messages) => ({
	'add-recipients-from-pool': messages['add-recipients-from-pool'],
	common: messages.common,
	countries: messages.countries,
	'create-program-wizard': messages['create-program-wizard'],
	'donation-wizard': messages['donation-wizard'],
	'website-common': messages['website-common'],
	'website-donate': messages['website-donate'],
	'website-journal': messages['website-journal'],
	'website-login': messages['website-login'],
	'website-me': messages['website-me'],
	'website-newsletter': messages['website-newsletter'],
	'website-open-source': messages['website-open-source'],
	'website-survey': messages['website-survey'],
});

const isMessageTree = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

// Overwrites English strings with translated ones in place, so the result keeps the shape of `Messages`.
const applyTranslation = (english: Record<string, unknown>, translation: unknown) => {
	for (const [key, englishValue] of Object.entries(english)) {
		const value = isMessageTree(translation) ? translation[key] : undefined;
		if (isMessageTree(englishValue)) {
			applyTranslation(englishValue, value);
		} else if (typeof value === 'string') {
			english[key] = value;
		}
	}
};

const loadNamespace = async (language: WebsiteLanguage, namespace: string): Promise<unknown> => {
	try {
		const imported: unknown = await import(`./locales/${language}/${namespace}.json`);

		return isMessageTree(imported) ? imported.default : undefined;
	} catch {
		// Not every language translates every namespace (e.g. Krio), English fills the gaps.
		return undefined;
	}
};

const mergeMessages = async (language: WebsiteLanguage): Promise<Messages> => {
	const translations = await Promise.all(
		Object.keys(englishMessages).map(async (namespace) => [namespace, await loadNamespace(language, namespace)] as const),
	);

	const messages = structuredClone(englishMessages);
	applyTranslation(messages, Object.fromEntries(translations));

	return messages;
};

const mergedMessages = new Map<WebsiteLanguage, Promise<Messages>>();

export const loadMessages = (language: WebsiteLanguage): Promise<Messages> => {
	if (language === 'en') {
		return Promise.resolve(englishMessages);
	}

	const cached = mergedMessages.get(language) ?? mergeMessages(language);
	mergedMessages.set(language, cached);

	return cached;
};
