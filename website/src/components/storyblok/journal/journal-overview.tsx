import type { BreadcrumbLinkType } from '@/components/breadcrumb/breadcrumb';
import { JournalArticleList } from '@/components/storyblok/journal/journal-article-list';
import { JournalBreadcrumb } from '@/components/storyblok/journal/journal-breadcrumb';
import { JournalPageShell } from '@/components/storyblok/journal/journal-page-shell';
import { JournalTypeTiles } from '@/components/storyblok/journal/journal-type-tiles';
import { MoreArticlesButton } from '@/components/storyblok/journal/more-articles-button';
import { PersonCarousel } from '@/components/storyblok/shared/person-carousel';
import type { ArticleType, Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency } from '@/lib/i18n/utils';
import type { JournalArticle, JournalArticlesSummary } from '@/modules/journal/journal.types';
import { Separator } from '@socialincome/design-system/data-display/separator/separator';
import { PageIntro } from '@socialincome/design-system/layout/page-intro/page-intro';
import type { ISbStoryData } from '@storyblok/js';

type Props = {
	breadcrumbs: BreadcrumbLinkType[];
	pageTitle: string;
	pageDescription?: string;
	editorsHeading: string;
	initialQuery: string;
	moreArticlesLabel: string;
	videoLabel: string;
	pathname: string;
	journalPath: string;
	activeTagSlug?: string;
	activeArticleTypeSlug?: string;
	lang: string;
	currency: WebsiteCurrency;
	articles: ISbStoryData<JournalArticle>[];
	authors: ISbStoryData<Person>[];
	articleTypes: ISbStoryData<ArticleType>[];
	allArticlesSummary: JournalArticlesSummary;
	articleTypeSummaries: Record<string, JournalArticlesSummary>;
	showMoreArticlesLink: boolean;
	roleLabels: Record<string, string>;
};

export const JournalOverview = ({
	breadcrumbs,
	pageTitle,
	pageDescription,
	editorsHeading,
	initialQuery,
	moreArticlesLabel,
	videoLabel,
	pathname,
	journalPath,
	activeTagSlug,
	activeArticleTypeSlug,
	lang,
	currency,
	articles,
	authors,
	articleTypes,
	allArticlesSummary,
	articleTypeSummaries,
	showMoreArticlesLink,
	roleLabels,
}: Props) => (
	<JournalPageShell>
		<JournalBreadcrumb links={breadcrumbs} />
		<PageIntro title={pageTitle} description={pageDescription} />

		<JournalTypeTiles
			overview={{
				journalPath,
				articleTypes,
				allArticlesSummary,
				articleTypeSummaries,
				activeTagSlug,
				activeArticleTypeSlug,
			}}
			lang={lang}
			currency={currency}
		/>

		<JournalArticleList
			articles={articles}
			initialQuery={initialQuery}
			lang={lang}
			currency={currency}
			videoLabel={videoLabel}
		/>

		{showMoreArticlesLink && <MoreArticlesButton label={moreArticlesLabel} pathname={pathname} />}

		{showMoreArticlesLink && authors.length > 0 && <Separator />}

		{authors.length > 0 && (
			<section>
				<PersonCarousel
					persons={authors}
					sidebar={{ heading: editorsHeading }}
					personLink={{ lang, currency }}
					size="small"
					roleLabels={roleLabels}
				/>
			</section>
		)}
	</JournalPageShell>
);
