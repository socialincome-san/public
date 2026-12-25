import { getCountryDescription, getCountrySlug } from '@/components/storyblok/country/country.utils';
import type { Country } from '@/generated/storyblok/types/109655/storyblok-components';
import { translateCountryName } from '@/lib/i18n/country-name';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getWebsiteBasePath } from '@/lib/i18n/utils';
import { getCountryByIsoCodeAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { getTranslations } from 'next-intl/server';

export type ResolvedProgramCountry = {
	isoCode: string;
	name: string;
	description?: Country['description'];
	href?: string;
};

export const resolveProgramCountry = async (
	countryIsoCode: string | undefined,
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
): Promise<ResolvedProgramCountry | undefined> => {
	if (!countryIsoCode || countryIsoCode === '-') {
		return undefined;
	}

	// Not the title of the Storyblok story, which is not translated into every language
	const name = translateCountryName(await getTranslations('countries'), countryIsoCode);
	let resolvedCountry: ResolvedProgramCountry | undefined;

	try {
		const countryResult = await getCountryByIsoCodeAction({ slug: countryIsoCode, language: lang });

		if (countryResult.success) {
			resolvedCountry = {
				isoCode: countryIsoCode,
				name,
				description: getCountryDescription(countryResult.data.content),
				href: `${getWebsiteBasePath(lang, currency)}/countries/${getCountrySlug(countryResult.data)}`,
			};
		}
	} finally {
		resolvedCountry ??= {
			isoCode: countryIsoCode,
			name,
		};
	}

	return resolvedCountry;
};
