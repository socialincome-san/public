import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { createWebsitePersonLink, getPersonAvatarSrc, getPersonDisplayName } from '@/lib/storyblok/storyblok-utils';
import { getPersonAction } from '@/modules/storyblok-content/storyblok-content.actions';

// The person story of whoever maintains the eligibility data
const DATA_CONTACT_SLUG = 'marc-werner';

export type CountryEligibilityContact = { name: string; href: string; imageSrc?: string };

export const getPersonContact = async (
	slug: string,
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
): Promise<CountryEligibilityContact | undefined> => {
	const result = await getPersonAction({ slug, language: lang });

	return result.success
		? {
				name: getPersonDisplayName(result.data),
				href: createWebsitePersonLink(result.data.slug, lang, currency),
				imageSrc: getPersonAvatarSrc(result.data) ?? undefined,
			}
		: undefined;
};

export const getCountryEligibilityContact = (lang: WebsiteLanguage, currency: WebsiteCurrency) =>
	getPersonContact(DATA_CONTACT_SLUG, lang, currency);
