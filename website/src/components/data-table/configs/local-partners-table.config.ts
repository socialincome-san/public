import { makeLocalPartnerColumns } from '@/components/data-table/columns/local-partners';
import type { DataTableConfig } from '@/components/data-table/table-config.types';
import type { LocalPartnerTableViewRow } from '@/modules/local-partners/local-partner.types';

export const localPartnersTableConfig: DataTableConfig<LocalPartnerTableViewRow> = {
	id: 'admin-local-partners',
	title: 'All Local Partners',
	emptyMessage: 'No local partners found',
	searchKeys: ['id', 'name', 'contactPerson', 'email', 'firebaseAuthUserId', 'contactNumber', 'focuses'],
	sortOptions: [
		{ id: 'name', label: 'Name' },
		{ id: 'contactPerson', label: 'Contact person' },
		{ id: 'email', label: 'Email' },
		{ id: 'contactNumber', label: 'Contact number' },
		{ id: 'focuses', label: 'Focuses' },
		{ id: 'recipientsCount', label: 'Recipients' },
		{ id: 'candidatesCount', label: 'Candidates' },
		{ id: 'createdAt', label: 'Created' },
		{ id: 'country', label: 'Country' },
	],
	makeColumns: makeLocalPartnerColumns,
	showColumnVisibilitySelector: true,
};

export const focusLocalPartnersTableConfig: DataTableConfig<LocalPartnerTableViewRow> = {
	...localPartnersTableConfig,
	id: 'focus-local-partners',
	title: 'Local partners',
	searchKeys: localPartnersTableConfig.searchKeys.filter((key) => key !== 'focuses'),
	sortOptions: localPartnersTableConfig.sortOptions?.filter(({ id }) => id !== 'focuses'),
	makeColumns: () => makeLocalPartnerColumns(true),
};
