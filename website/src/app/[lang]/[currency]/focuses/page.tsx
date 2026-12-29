import { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { pickCommunityPage } from '@/components/community/pick-community-page';
import { FocusesOverviewPage } from '@/components/storyblok/focus/focuses-overview-page';
import type { FocusOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getFocusesOverviewStoryPath } from '@/lib/storyblok/storyblok-paths';
import { getTitleAndTextMetadata } from '@/lib/storyblok/storyblok-utils';
import { getCommunityPanelData } from '@/modules/community/community.cache';
import { getStoryWithFallback } from '@/modules/storyblok-content/storyblok-content.cache';
import type { ISbStoryData } from '@storyblok/js';
import { notFound } from 'next/navigation';

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = toWebsiteLanguage((await params).lang);
	const overviewResult = await getStoryWithFallback<ISbStoryData<FocusOverview>>(getFocusesOverviewStoryPath(), lang);

	return getPageMetadata(lang, 'focuses', overviewResult.success ? getTitleAndTextMetadata(overviewResult.data) : {});
};

export default async function FocusesOverviewRoute({ params, searchParams }: DefaultPageProps) {
	const { lang, currency } = await params;
	const overviewResult = await getStoryWithFallback<ISbStoryData<FocusOverview>>(getFocusesOverviewStoryPath(), lang);

	if (!overviewResult.success) {
		return notFound();
	}

	return (
		<FocusesOverviewPage
			overview={overviewResult.data}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			searchParams={searchParams}
			community={getCommunityPanelData(pickCommunityPage(overviewResult.data.content), lang, toWebsiteCurrency(currency))}
		/>
	);
}
