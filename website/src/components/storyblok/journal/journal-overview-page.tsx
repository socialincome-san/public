import type { AnySearchParams } from '@/app/page-props';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { Community } from '@/components/community/community';
import { PageBlocks, type PageBlock } from '@/components/content-types/page';
import { JournalOverview } from '@/components/storyblok/journal/journal-overview';
import {
	getJournalSearchQuery,
	hasJournalFilter,
	loadJournalOverview,
} from '@/components/storyblok/journal/load-journal-overview';
import type { JournalOverview as JournalOverviewContent } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { Result } from '@/lib/result';
import type { CommunityPanelData } from '@/modules/community/community.types';
import type { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

// pages/journal/journal could also hold a story of another type, such as an article with that slug
export const hasJournalOverviewBlocks = (overview: ISbStoryData<{ component: string; content?: unknown }>) => {
	const { component, content } = overview.content;

	return component === 'journalOverview' && Array.isArray(content) && content.length > 0;
};

type Props = {
	// Missing while the story does not exist or cannot be loaded
	overview?: ISbStoryData<JournalOverviewContent>;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams: Promise<AnySearchParams>;
	// Belongs to the story, so it is missing with it
	community?: Promise<Result<CommunityPanelData | null>>;
};

// A filtered view is introduced by the article type or tag instead of the journal, also when the story has no intro
const withFilterIntro = (blocks: PageBlock[], title: string, description: string | undefined): PageBlock[] => {
	const introIndex = blocks.findIndex((block) => block.component === 'pageIntro');
	if (introIndex === -1) {
		return [
			{ component: 'pageIntro', _uid: 'journal-filter-intro', title, description, marginTop: 'none', marginBottom: 'md' },
			...blocks,
		];
	}

	return blocks.map((block, index) =>
		index === introIndex && block.component === 'pageIntro' ? { ...block, title, description } : block,
	);
};

export const JournalOverviewPage = async ({ overview, lang, currency, searchParams, community }: Props) => {
	const resolvedSearchParams = await searchParams;
	const [t, pageResult, communityResult] = await Promise.all([
		getTranslations('website-journal'),
		loadJournalOverview(lang, currency, resolvedSearchParams),
		community,
	]);

	if (!pageResult.success) {
		notFound();
	}

	const blocks = overview && hasJournalOverviewBlocks(overview) ? overview.content.content : undefined;

	// Remove once the overview story is published with blocks in every language
	if (!overview || !blocks) {
		return (
			<JournalOverview
				{...pageResult.data}
				editorsHeading={t('overview.editors')}
				initialQuery={getJournalSearchQuery(resolvedSearchParams)}
				moreArticlesLabel={t('overview.more-articles')}
				videoLabel={t('badge.video')}
				lang={lang}
				currency={currency}
			/>
		);
	}

	const { breadcrumbs, pageTitle, pageDescription } = pageResult.data;

	return (
		<div className="flex flex-col gap-8 py-8">
			<Breadcrumb
				links={breadcrumbs}
				layout="section"
				aside={communityResult?.success && communityResult.data ? <Community data={communityResult.data} /> : null}
			/>
			<PageBlocks
				blocks={hasJournalFilter(resolvedSearchParams) ? withFilterIntro(blocks, pageTitle, pageDescription) : blocks}
				lang={lang}
				currency={currency}
				storyUuid={overview.uuid}
				searchParams={searchParams}
			/>
		</div>
	);
};
