import type { AnySearchParams } from '@/app/page-props';
import { CampaignsGridSection } from '@/components/campaign/campaigns-grid-section';
import { CampaignsOverview } from '@/components/campaign/campaigns-overview';
import { getCampaignCards } from '@/components/campaign/get-teaser-campaigns';
import { hasBlockButton } from '@/components/content-blocks/block-button';
import { blockMargins } from '@/components/content-blocks/block-margins';
import {
	getGridCampaignActivity,
	limitGridCampaigns,
	sortGridCampaigns,
} from '@/components/content-blocks/campaign-grid.utils';
import { StoryblokMarkdown } from '@/components/storyblok-markdown';
import type { CampaignGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { resolveStoryblokLink } from '@/lib/storyblok/storyblok-utils';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { Suspense } from 'react';

type Props = {
	blok: CampaignGrid;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// The filter bar keeps its filter and search in the URL
	searchParams?: Promise<AnySearchParams>;
};

const getGridCampaigns = async (blok: CampaignGrid, lang: WebsiteLanguage) => {
	const { campaigns, statsById } = await getCampaignCards(lang, getGridCampaignActivity(blok));

	return { campaigns: sortGridCampaigns(campaigns, blok.sortBy, statsById, lang), statsById };
};

const FilteredCampaigns = async ({ blok, lang, currency, searchParams }: Props) => {
	const [{ campaigns, statsById }, resolvedSearchParams] = await Promise.all([getGridCampaigns(blok, lang), searchParams]);

	return (
		<CampaignsOverview
			campaigns={campaigns}
			statsById={statsById}
			lang={lang}
			currency={currency}
			searchParams={resolvedSearchParams ?? {}}
		/>
	);
};

export const CampaignGridBlock = async ({ blok, lang, currency, searchParams }: Props) => {
	const button = blok.button?.[0];
	const section = {
		heading: blok.heading ? <StoryblokMarkdown>{blok.heading}</StoryblokMarkdown> : undefined,
		cta:
			button && hasBlockButton(button, undefined, lang, currency)
				? { href: resolveStoryblokLink(button.link, lang, currency), label: button.label?.trim() ?? '' }
				: undefined,
	};

	if (blok.showFilters) {
		return (
			<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
				<CampaignsGridSection {...section}>
					<Suspense fallback={<AppLoadingSkeleton />}>
						<FilteredCampaigns blok={blok} lang={lang} currency={currency} searchParams={searchParams} />
					</Suspense>
				</CampaignsGridSection>
			</BlockWrapper>
		);
	}

	const { campaigns, statsById } = await getGridCampaigns(blok, lang);
	const visibleCampaigns = limitGridCampaigns(campaigns, blok.maxCampaigns);
	if (visibleCampaigns.length === 0) {
		return null;
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<CampaignsGridSection {...section}>
				<CampaignsOverview campaigns={visibleCampaigns} statsById={statsById} lang={lang} currency={currency} />
			</CampaignsGridSection>
		</BlockWrapper>
	);
};
