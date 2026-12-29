import type { AnySearchParams } from '@/app/page-props';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { Community } from '@/components/community/community';
import { PageBlocks } from '@/components/content-types/page';
import type { ProgramOverview } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { Result } from '@/lib/result';
import { getTitleAndTextMetadata } from '@/lib/storyblok/storyblok-utils';
import type { CommunityPanelData } from '@/modules/community/community.types';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { PageIntro } from '@socialincome/design-system/layout/page-intro/page-intro';
import type { ISbStoryData } from '@storyblok/js';
import { Suspense } from 'react';
import { getProgramsOverviewBlocks } from './program.utils';
import { ProgramsOverviewSection } from './programs-overview-section';

type Props = {
	overview: ISbStoryData<ProgramOverview>;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams: Promise<AnySearchParams>;
	community: Promise<Result<CommunityPanelData | null>>;
};

export const ProgramsOverviewPage = async ({ overview, lang, currency, searchParams, community }: Props) => {
	const blocks = getProgramsOverviewBlocks(overview);
	const [breadcrumbLinks, communityResult] = await Promise.all([
		buildBreadcrumbLinks({
			fullSlug: overview.full_slug,
			currentLabel: overview.name,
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
			{blocks ? (
				<PageBlocks blocks={blocks} lang={lang} currency={currency} storyUuid={overview.uuid} searchParams={searchParams} />
			) : (
				// Remove once every published overview story has blocks
				<LegacyProgramsOverview overview={overview} lang={lang} currency={currency} searchParams={searchParams} />
			)}
		</div>
	);
};

const LegacyProgramsOverview = ({ overview, lang, currency, searchParams }: Omit<Props, 'community'>) => {
	const { title, description } = getTitleAndTextMetadata(overview);
	const showFilters = overview.content.showFilters !== false;

	return (
		<BlockWrapper marginTop="none" marginBottom="none">
			<PageIntro title={title} description={description} />
			<section className="mt-8 flex flex-col gap-6">
				<Suspense fallback={<AppLoadingSkeleton />}>
					<ProgramsOverviewSection
						lang={lang}
						currency={currency}
						searchParams={showFilters ? searchParams : Promise.resolve({})}
						showFilters={showFilters}
					/>
				</Suspense>
			</section>
		</BlockWrapper>
	);
};
