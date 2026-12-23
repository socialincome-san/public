import { makeCampaignColumns, makeProgramCampaignColumns } from '@/components/data-table/columns/campaigns';
import type { DataTableConfig } from '@/components/data-table/table-config.types';
import type { CampaignTableViewRow } from '@/modules/campaigns/campaign.types';

export const campaignsTableConfig: DataTableConfig<CampaignTableViewRow> = {
	id: 'campaigns',
	title: 'Campaigns',
	emptyMessage: 'No campaigns found',
	searchKeys: ['id', 'title', 'programName', 'link'],
	sortOptions: [
		{ id: 'title', label: 'Title' },
		{ id: 'currency', label: 'Currency' },
		{ id: 'endDate', label: 'End date' },
		{ id: 'isActive', label: 'Status' },
		{ id: 'programName', label: 'Program' },
		{ id: 'createdAt', label: 'Created' },
	],
	makeColumns: makeCampaignColumns,
	showColumnVisibilitySelector: true,
};

export const programCampaignsTableConfig: DataTableConfig<CampaignTableViewRow> = {
	...campaignsTableConfig,
	id: 'program-campaigns',
	searchKeys: campaignsTableConfig.searchKeys.filter((key) => key !== 'programName'),
	sortOptions: campaignsTableConfig.sortOptions?.filter((option) => option.id !== 'programName'),
	makeColumns: makeProgramCampaignColumns,
};
