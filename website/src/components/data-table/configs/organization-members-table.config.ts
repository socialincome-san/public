import { makeOrganizationMemberColumns } from '@/components/data-table/columns/organization-members';
import type { DataTableConfig } from '@/components/data-table/table-config.types';
import type { OrganizationMemberTableViewRow } from '@/modules/organizations/organization.types';

export const organizationMembersTableConfig: DataTableConfig<OrganizationMemberTableViewRow> = {
	id: 'organization-members',
	title: 'Organization Members',
	emptyMessage: 'No members found',
	searchKeys: ['id', 'firstName', 'lastName', 'email'],
	sortOptions: [
		{ id: 'member', label: 'Member' },
		{ id: 'email', label: 'Email' },
		{ id: 'country', label: 'Country' },
		{ id: 'role', label: 'Role' },
	],
	makeColumns: () => makeOrganizationMemberColumns(),
	showColumnVisibilitySelector: true,
};

export const organizationAdminMembersTableConfig: DataTableConfig<OrganizationMemberTableViewRow> = {
	...organizationMembersTableConfig,
	id: 'organization-admin-members',
	title: 'Members',
	makeColumns: () => makeOrganizationMemberColumns(true),
};
