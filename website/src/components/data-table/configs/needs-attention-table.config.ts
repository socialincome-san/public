import { makeNeedsAttentionColumns } from '@/components/data-table/columns/needs-attention';
import { TableQueryState } from '@/components/data-table/query-state';
import type { DataTableConfig, TableFilterConfig } from '@/components/data-table/table-config.types';
import type { NeedsAttentionTableViewRow, RecipientProgramFilterOption } from '@/modules/recipients/recipient.types';

type NeedsAttentionFilterArgs = {
	query?: TableQueryState & { totalRows: number };
	programFilterOptions: RecipientProgramFilterOption[];
	localPartnerFilterOptions: { id: string; name: string }[];
};

// Without a status in the URL the list shows only open cases, so 'all' needs its own value
const reviewStatusOptions = [
	{ value: 'open', label: 'Flagged' },
	{ value: 'resolved', label: 'Resolved' },
	{ value: 'all', label: 'All' },
];

export const needsAttentionTableConfig: DataTableConfig<NeedsAttentionTableViewRow> = {
	id: 'needs-attention',
	title: 'Needs Attention',
	emptyMessage: 'No recipients found',
	searchKeys: ['id', 'recipientName', 'programName', 'localPartnerName'],
	sortOptions: [
		{ id: 'recipientName', label: 'Recipient' },
		{ id: 'programName', label: 'Program' },
		{ id: 'localPartnerName', label: 'Local partner' },
		{ id: 'status', label: 'Status' },
		{ id: 'source', label: 'Added' },
		{ id: 'payoutsReceived', label: 'Payouts' },
		{ id: 'since', label: 'Since' },
		{ id: 'resolvedAt', label: 'Resolved' },
	],
	initialSorting: [{ id: 'since', desc: true }],
	makeColumns: makeNeedsAttentionColumns,
	showColumnVisibilitySelector: true,
};

export const getNeedsAttentionTableFilters = ({
	query,
	programFilterOptions,
	localPartnerFilterOptions,
}: NeedsAttentionFilterArgs): TableFilterConfig[] => {
	if (!query) {
		return [];
	}

	return [
		{
			id: 'reviewStatus',
			queryKey: 'reviewStatus',
			label: 'Status',
			placeholder: 'Flagged',
			value: query.reviewStatus === 'resolved' || query.reviewStatus === 'all' ? query.reviewStatus : 'open',
			options: reviewStatusOptions,
		},
		{
			id: 'program',
			queryKey: 'programId',
			label: 'Program',
			placeholder: 'All programs',
			value: query.programId,
			options: programFilterOptions.map((program) => ({ value: program.id, label: program.name })),
		},
		{
			id: 'localPartner',
			queryKey: 'localPartnerId',
			label: 'Local partner',
			placeholder: 'All local partners',
			value: query.localPartnerId,
			options: localPartnerFilterOptions.map((localPartner) => ({ value: localPartner.id, label: localPartner.name })),
		},
	];
};
