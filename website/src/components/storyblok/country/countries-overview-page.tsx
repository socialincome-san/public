import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { Community } from '@/components/community/community';
import { CountriesOverview } from '@/components/storyblok/country/countries-overview';
import type { CountryStory } from '@/components/storyblok/country/country.types';
import { getCountryIsoCode } from '@/components/storyblok/country/country.utils';
import type { CountryOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { Result } from '@/lib/result';
import type { CommunityPanelData } from '@/modules/community/community.types';
import { getPublicCountryStatsByIsoCodesAction } from '@/modules/countries/country.actions';
import { getCountriesAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { ISbStoryData } from '@storyblok/js';

type Props = {
	overview: ISbStoryData<CountryOverview>;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	community: Promise<Result<CommunityPanelData | null>>;
};

export const CountriesOverviewPage = async ({ overview, lang, currency, community }: Props) => {
	const countriesResult = await getCountriesAction(lang);
	const countries: CountryStory[] = countriesResult.success ? countriesResult.data : [];
	const isoCodes = [...new Set(countries.map((country) => getCountryIsoCode(country.content)).filter(Boolean))];
	const statsResult = await getPublicCountryStatsByIsoCodesAction(isoCodes);
	const statsByIsoCode = statsResult.success ? statsResult.data : {};
	const title = overview.content.title?.trim() ?? overview.name;
	const text = overview.content.text?.trim();
	const [breadcrumbLinks, communityResult] = await Promise.all([
		buildBreadcrumbLinks({
			fullSlug: overview.full_slug,
			currentLabel: title,
			lang,
			currency,
			includeCurrentLabel: false,
		}),
		community,
	]);

	return (
		<div className="flex flex-col gap-8 py-8">
			<Breadcrumb
				links={breadcrumbLinks}
				layout="section"
				aside={communityResult.success && communityResult.data ? <Community data={communityResult.data} /> : null}
			/>
			<CountriesOverview
				countries={countries}
				statsByIsoCode={statsByIsoCode}
				lang={lang}
				currency={currency}
				title={title}
				text={text}
			/>
		</div>
	);
};
