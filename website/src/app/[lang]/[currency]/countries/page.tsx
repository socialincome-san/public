import { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { pickCommunityPage } from '@/components/community/pick-community-page';
import { CountriesOverviewPage } from '@/components/storyblok/country/countries-overview-page';
import type { CountryOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getCountriesOverviewStoryPath } from '@/lib/storyblok/storyblok-paths';
import { getTitleAndTextMetadata } from '@/lib/storyblok/storyblok-utils';
import { getCommunityPanelData } from '@/modules/community/community.cache';
import { getStoryWithFallback } from '@/modules/storyblok-content/storyblok-content.cache';
import type { ISbStoryData } from '@storyblok/js';
import { notFound } from 'next/navigation';

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = toWebsiteLanguage((await params).lang);
	const overviewResult = await getStoryWithFallback<ISbStoryData<CountryOverview>>(getCountriesOverviewStoryPath(), lang);

	return getPageMetadata(lang, 'countries', overviewResult.success ? getTitleAndTextMetadata(overviewResult.data) : {});
};

export default async function CountriesOverviewRoute({ params }: DefaultPageProps) {
	const { lang, currency } = await params;
	const overviewResult = await getStoryWithFallback<ISbStoryData<CountryOverview>>(getCountriesOverviewStoryPath(), lang);

	if (!overviewResult.success) {
		return notFound();
	}

	return (
		<CountriesOverviewPage
			overview={overviewResult.data}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			community={getCommunityPanelData(pickCommunityPage(overviewResult.data.content), lang, toWebsiteCurrency(currency))}
		/>
	);
}
