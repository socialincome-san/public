import { makeCampaignColumns, makeProgramCampaignColumns } from '@/components/data-table/columns/campaigns';
import type { TableQueryState } from '@/components/data-table/query-state';
import type { DataTableConfig, TableFilterConfig } from '@/components/data-table/table-config.types';
import type { CampaignFilterOptions, CampaignTableViewRow } from '@/modules/campaigns/campaign.types';

export const campaignsTableConfig: DataTableConfig<CampaignTableViewRow> = {
	id: 'campaigns',
	title: 'Campaigns',
	emptyMessage: 'No campaigns found',
	searchKeys: ['id', 'title', 'authorEmail', 'programName', 'link'],
	sortOptions: [
		{ id: 'country', label: 'Country' },
		{ id: 'title', label: 'Title' },
		{ id: 'authorEmail', label: 'Author email' },
		{ id: 'amountCollected', label: 'Raised' },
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
	searchKeys: ['id', 'title', 'link'],
	sortOptions: [
		{ id: 'title', label: 'Title' },
		{ id: 'currency', label: 'Currency' },
		{ id: 'endDate', label: 'End date' },
		{ id: 'isActive', label: 'Status' },
		{ id: 'createdAt', label: 'Created' },
	],
	makeColumns: makeProgramCampaignColumns,
};

export const getCampaignsTableFilters = (
	query: TableQueryState,
	filterOptions: CampaignFilterOptions,
): TableFilterConfig[] => [
	{
		id: 'campaignStatus',
		queryKey: 'campaignStatus',
		label: 'Status',
		placeholder: 'All statuses',
		value: query.campaignStatus,
		options: [
			{ value: 'active', label: 'Active' },
			{ value: 'inactive', label: 'Inactive' },
		],
	},
	{
		id: 'program',
		queryKey: 'programId',
		label: 'Program',
		placeholder: 'All programs',
		value: query.programId,
		options: filterOptions.programs,
	},
	{
		id: 'country',
		queryKey: 'country',
		label: 'Country',
		placeholder: 'All countries',
		value: query.country,
		options: filterOptions.countries,
	},
];
