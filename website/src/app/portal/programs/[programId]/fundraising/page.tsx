import type { SearchParamsPageProps } from '@/app/page-props';
import CampaignsTable from '@/app/portal/management/campaigns/campaigns-table';
import { getCampaignTableView } from '@/app/portal/management/campaigns/campaigns-table.server';
import { programCampaignsTableConfig } from '@/components/data-table/configs/campaigns-table.config';
import { tableQueryFromSearchParams } from '@/components/data-table/query-state';
import { defaultLanguage } from '@/lib/i18n/utils';
import { getProgramCampaignTableEntries } from '@/modules/campaigns/campaign.service';
import { getCampaigns, getPrograms } from '@/modules/storyblok-content/storyblok-content.cache';
import { requireSession } from '@/server/session';
import { Card } from '@socialincome/design-system/data-display/card/card';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

type Props = SearchParamsPageProps & { params: Promise<{ programId: string }> };

export default function ProgramFundraisingPage({ params, searchParams }: Props) {
	return (
		<BlockWrapper marginTop="none" marginBottom="none">
			<Card>
				<Suspense fallback={<AppLoadingSkeleton />}>
					<FundraisingProgramScopedDataLoader params={params} searchParams={searchParams} />
				</Suspense>
			</Card>
		</BlockWrapper>
	);
}

const FundraisingProgramScopedDataLoader = async ({ params, searchParams }: Props) => {
	const { programId } = await params;
	const resolvedSearchParams = await searchParams;
	const user = await requireSession('user');
	const tableQuery = tableQueryFromSearchParams(resolvedSearchParams, user.tablePageSize);

	const [campaignsResult, campaignStoriesResult, programsResult] = await Promise.all([
		getProgramCampaignTableEntries(user.id, programId),
		getCampaigns(defaultLanguage),
		getPrograms(defaultLanguage),
	]);

	const t = await getTranslations('website-common');

	if (campaignsResult.success && !campaignsResult.data.canListCampaigns) {
		return (
			<Alert>
				<AlertDescription>{t('program-detail-page.fundraising-operators-only')}</AlertDescription>
			</Alert>
		);
	}

	const campaignStories = campaignStoriesResult.success ? campaignStoriesResult.data : [];
	const programStories = programsResult.success ? programsResult.data : [];
	const campaignTableView = campaignsResult.success
		? getCampaignTableView(campaignsResult.data.entries, campaignStories, programStories, tableQuery, [
				'id',
				'slug',
				'title',
				'link',
			])
		: { tableRows: [], totalCount: 0 };
	const error = campaignsResult.success ? null : campaignsResult.error;

	return (
		<CampaignsTable
			rows={campaignTableView.tableRows}
			error={error}
			query={{ ...tableQuery, totalRows: campaignTableView.totalCount }}
			titleInfoTooltip={t('program-detail-page.fundraising-info')}
			config={programCampaignsTableConfig}
		/>
	);
};
