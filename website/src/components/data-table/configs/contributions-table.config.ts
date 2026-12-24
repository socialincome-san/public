import { makeContributionsColumns } from '@/components/data-table/columns/contributions';
import { TableQueryState } from '@/components/data-table/query-state';
import type { DataTableConfig, TableFilterConfig } from '@/components/data-table/table-config.types';
import {
	CONTRIBUTION_SOURCE_TYPE_LABELS,
	type ContributionFilterOptions,
	type ContributionTableViewRow,
} from '@/modules/contributions/contribution.types';
import { linkedRecordFilter } from './linked-record-filter';

type ContributionFiltersArgs = {
	query?: TableQueryState & { totalRows: number };
	filterOptions: ContributionFilterOptions;
};

export const contributionsTableConfig: DataTableConfig<ContributionTableViewRow> = {
	id: 'contributions',
	title: 'Contributions',
	emptyMessage: 'No contributions found',
	searchKeys: ['id', 'firstName', 'lastName', 'email', 'campaignTitle', 'programName'],
	sortOptions: [
		{ id: 'contributor', label: 'Contributor' },
		{ id: 'email', label: 'Email' },
		{ id: 'amount', label: 'Amount' },
		{ id: 'campaignTitle', label: 'Campaign' },
		{ id: 'programName', label: 'Program' },
		{ id: 'createdAt', label: 'Created' },
	],
	makeColumns: () => makeContributionsColumns(),
	showColumnVisibilitySelector: true,
};

export const contributorContributionsTableConfig: DataTableConfig<ContributionTableViewRow> = {
	...contributionsTableConfig,
	id: 'contributor-contributions',
	searchKeys: ['id', 'campaignTitle', 'programName'],
	sortOptions: contributionsTableConfig.sortOptions?.filter(({ id }) => id !== 'contributor' && id !== 'email'),
	makeColumns: () => makeContributionsColumns({ hideContributor: true }),
};

export const campaignContributionsTableConfig: DataTableConfig<ContributionTableViewRow> = {
	...contributionsTableConfig,
	id: 'campaign-contributions',
	searchKeys: ['id', 'firstName', 'lastName', 'email'],
	sortOptions: contributionsTableConfig.sortOptions?.filter(({ id }) => id !== 'campaignTitle' && id !== 'programName'),
	makeColumns: () => makeContributionsColumns({ hideCampaign: true }),
};

export const getContributionsTableFilters = ({ query, filterOptions }: ContributionFiltersArgs): TableFilterConfig[] => {
	if (!query) {
		return [];
	}

	return [
		{
			id: 'campaign',
			queryKey: 'campaignId',
			label: 'Campaign',
			placeholder: 'All campaigns',
			value: query.campaignId,
			options: filterOptions.campaigns,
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
			id: 'paymentEventType',
			queryKey: 'paymentEventType',
			label: 'Payment type',
			placeholder: 'All payment types',
			value: query.paymentEventType,
			options: filterOptions.paymentEventTypes,
		},
		{
			id: 'sourceType',
			queryKey: 'sourceType',
			label: 'Funding source',
			placeholder: 'All funding sources',
			value: query.sourceType,
			options: Object.entries(CONTRIBUTION_SOURCE_TYPE_LABELS).map(([value, label]) => ({ value, label })),
		},
		...linkedRecordFilter({
			id: 'contributor',
			queryKey: 'contributorId',
			label: 'Contributor',
			placeholder: 'All contributors',
			value: query.contributorId,
			options: filterOptions.contributors,
		}),
	];
};
