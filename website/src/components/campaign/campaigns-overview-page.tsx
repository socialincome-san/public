import type { AnySearchParams } from '@/app/page-props';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { buildCampaignSubmissionLabels } from '@/components/campaign/build-campaign-submission-labels';
import { CampaignsOverview } from '@/components/campaign/campaigns-overview';
import { CreateCampaignButton } from '@/components/campaign/create-campaign-button';
import { getCampaignCards } from '@/components/campaign/get-teaser-campaigns';
import type { CampaignOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { PageIntro } from '@socialincome/design-system/layout/page-intro/page-intro';
import type { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

type Props = {
	overview: ISbStoryData<CampaignOverview>;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams: Promise<AnySearchParams>;
};

const FilteredCampaigns = async ({
	lang,
	currency,
	searchParams,
	showFilters,
}: Omit<Props, 'overview'> & { showFilters: boolean }) => {
	const [{ campaigns, statsById }, resolvedSearchParams] = await Promise.all([
		// Activity filter is applied in CampaignsOverview via campaign.isActive.
		getCampaignCards(lang, 'all'),
		searchParams,
	]);

	return (
		<CampaignsOverview
			campaigns={campaigns}
			statsById={statsById}
			lang={lang}
			currency={currency}
			searchParams={showFilters ? resolvedSearchParams : {}}
			showFilters={showFilters}
		/>
	);
};

export const CampaignsOverviewPage = async ({ overview, lang, currency, searchParams }: Props) => {
	const title = overview.content.title?.trim() ?? overview.name;
	const text = overview.content.text?.trim();
	const [breadcrumbLinks, t] = await Promise.all([
		buildBreadcrumbLinks({
			fullSlug: overview.full_slug,
			currentLabel: title,
			lang,
			currency,
		}),
		getTranslations('website-common'),
	]);

	return (
		<div className="flex flex-col gap-8 py-8">
			<Breadcrumb links={breadcrumbLinks} layout="section" />
			<BlockWrapper marginTop="none" marginBottom="none">
				<div className="flex w-full flex-col gap-8">
					<PageIntro title={title} description={text} />
					<div className="flex justify-end">
						<CreateCampaignButton
							label={t('campaigns-page.create-campaign')}
							labels={buildCampaignSubmissionLabels(t)}
							lang={lang}
							currency={currency}
						/>
					</div>
					<Suspense fallback={<AppLoadingSkeleton />}>
						<FilteredCampaigns
							lang={lang}
							currency={currency}
							searchParams={searchParams}
							showFilters={overview.content.showFilters !== false}
						/>
					</Suspense>
				</div>
			</BlockWrapper>
		</div>
	);
};
