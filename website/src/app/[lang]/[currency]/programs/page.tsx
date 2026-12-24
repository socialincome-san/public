import { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { pickCommunityPage } from '@/components/community/pick-community-page';
import { getProgramsOverviewBlocks } from '@/components/storyblok/program/program.utils';
import { ProgramsOverviewPage } from '@/components/storyblok/program/programs-overview-page';
import type { ProgramOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getProgramsOverviewStoryPath } from '@/lib/storyblok/storyblok-paths';
import { getPageStoryMetadata } from '@/lib/storyblok/storyblok-richtext';
import { getStoryblokMetadataImage, getTitleAndTextMetadata } from '@/lib/storyblok/storyblok-utils';
import { getCommunityPanelData } from '@/modules/community/community.cache';
import { getStoryWithFallback } from '@/modules/storyblok-content/storyblok-content.cache';
import type { ISbStoryData } from '@storyblok/js';
import { notFound } from 'next/navigation';

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = toWebsiteLanguage((await params).lang);
	const overviewResult = await getStoryWithFallback<ISbStoryData<ProgramOverview>>(getProgramsOverviewStoryPath(), lang);
	if (!overviewResult.success) {
		return getPageMetadata(lang, 'programs', {});
	}
	if (!getProgramsOverviewBlocks(overviewResult.data)) {
		return getPageMetadata(lang, 'programs', getTitleAndTextMetadata(overviewResult.data));
	}
	const { title: storyTitle, description, image } = getPageStoryMetadata(overviewResult.data.content);
	const title = storyTitle ?? overviewResult.data.name;

	return getPageMetadata(lang, 'programs', {
		title,
		description,
		...(image ? { image: getStoryblokMetadataImage(image, title) } : {}),
	});
};

export default async function ProgramsOverviewRoute({ params, searchParams }: DefaultPageProps) {
	const { lang, currency } = await params;
	const overviewResult = await getStoryWithFallback<ISbStoryData<ProgramOverview>>(getProgramsOverviewStoryPath(), lang);

	if (!overviewResult.success) {
		return notFound();
	}

	return (
		<ProgramsOverviewPage
			overview={overviewResult.data}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			searchParams={searchParams}
			community={getCommunityPanelData(pickCommunityPage(overviewResult.data.content), lang, toWebsiteCurrency(currency))}
		/>
	);
}
