import type { WebsiteCurrency } from '@/lib/i18n/utils';
import { createWebsiteJournalArticleTypeLink, getArticleTypeLabel } from '@/lib/storyblok/storyblok-utils';
import type { JournalArticlesSummary, JournalOverviewPageData } from '@/modules/journal/journal.types';
import { TileNav, type TileNavItem } from '@socialincome/design-system/navigation/tile-nav/tile-nav';
import { getTranslations } from 'next-intl/server';

type Props = {
	overview: Pick<
		JournalOverviewPageData,
		| 'journalPath'
		| 'articleTypes'
		| 'allArticlesSummary'
		| 'articleTypeSummaries'
		| 'activeTagSlug'
		| 'activeArticleTypeSlug'
	>;
	lang: string;
	currency: WebsiteCurrency;
};

export const JournalTypeTiles = async ({ overview, lang, currency }: Props) => {
	const t = await getTranslations('website-journal');
	const { journalPath, articleTypes, allArticlesSummary, articleTypeSummaries, activeTagSlug, activeArticleTypeSlug } =
		overview;
	// By article type slug. A type added in Storyblok has no description until it gets one here.
	const descriptions: Partial<Record<string, string>> = {
		perspectives: t('overview.type-descriptions.perspectives'),
		'field-notes': t('overview.type-descriptions.field-notes'),
		'news-analysis': t('overview.type-descriptions.news-analysis'),
		resources: t('overview.type-descriptions.resources'),
	};
	const summaryProps = ({ count, latestAuthors }: JournalArticlesSummary) => ({
		count,
		countLabel: t('overview.article-count', { count }),
		people: latestAuthors.map(({ name, avatarSrc }) => ({ name, imageSrc: avatarSrc })),
	});
	const items: TileNavItem[] = [
		{
			href: journalPath,
			title: t('overview.all'),
			description: t('overview.type-descriptions.all'),
			active: !activeTagSlug && !activeArticleTypeSlug,
			...summaryProps(allArticlesSummary),
		},
		...articleTypes.map((articleType) => ({
			href: createWebsiteJournalArticleTypeLink(articleType.slug, lang, currency),
			title: getArticleTypeLabel(articleType),
			description: descriptions[articleType.slug],
			active: activeArticleTypeSlug === articleType.slug,
			...summaryProps(articleTypeSummaries[articleType.slug] ?? { count: 0, latestAuthors: [] }),
		})),
	];

	return <TileNav label={t('overview.type-nav-label')} items={items} />;
};
