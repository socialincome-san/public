import { prisma } from '@/lib/database/prisma';
import type { Page } from '@playwright/test';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import { clickDataTableActionItem, expectToHaveScreenshot } from '../../../utils';

const selectedUserEmails = ['power@portal.test', 'sl1@portal.test'];
const expectedProgramAccesses = [
	{ permission: 'owner', programId: 'program-si-core-sl' },
	{ permission: 'operator', programId: 'program-si-women-support-sl' },
];

const selectAccesses = async (form: Form) => {
	await form.selectMany('users', ['si_power_user global_owner', 'si_sl_user_1 owner']);
	await form.selectMany('ownedPrograms', ['Sierra Leone Unconditional']);
	await form.selectMany('operatedPrograms', ['Financial Skills for Women']);
};

const accessesOf = async (organizationId: string) => {
	const [organizationAccesses, programAccesses, selectedUsers] = await Promise.all([
		prisma.organizationAccess.findMany({ where: { organizationId }, select: { userId: true } }),
		prisma.programAccess.findMany({ where: { organizationId }, select: { permission: true, programId: true } }),
		prisma.user.findMany({ where: { contact: { email: { in: selectedUserEmails } } }, select: { id: true } }),
	]);

	return {
		userIds: organizationAccesses.map((access) => access.userId).sort(),
		selectedUserIds: selectedUsers.map((user) => user.id).sort(),
		programAccesses,
	};
};

const createOrganization = (name: string) =>
	prisma.organization.create({ data: { name }, select: { id: true, name: true } });

const openOrganization = async (page: Page, name: string) => {
	await page.goto(`/portal/admin/organizations?page=1&pageSize=10&search=${encodeURIComponent(name)}`);
	await page.getByRole('cell', { name }).click();
	await expect(page.getByTestId('dynamic-form')).toBeVisible();
};

test('admin organizations: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/organizations?sortBy=name&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin organizations: search from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/organizations?page=1&pageSize=10&sortBy=name&sortDirection=asc&search=Social%20Income');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin organizations: sorting from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/organizations?page=1&pageSize=10&sortBy=name&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin organizations: adding an organization saves its users and program permissions', async ({ page, form }) => {
	const name = `E2E Organization ${Date.now()}`;

	await page.goto('/portal/admin/organizations');
	await clickDataTableActionItem(page, 'data-table-action-item-add-organization');
	await form.fill({ name });
	await selectAccesses(form);
	await form.save();

	const created = await prisma.organization.findUniqueOrThrow({ where: { name }, select: { id: true } });
	const { userIds, selectedUserIds, programAccesses } = await accessesOf(created.id);
	expect(userIds).toEqual(selectedUserIds);
	expect(programAccesses).toEqual(expect.arrayContaining(expectedProgramAccesses));
});

test('admin organizations: editing an organization updates its users and program permissions', async ({ page, form }) => {
	const organization = await createOrganization(`E2E Update Organization ${Date.now()}`);

	await openOrganization(page, organization.name);
	await form.fill({ name: `${organization.name} Updated` });
	await selectAccesses(form);
	await form.save();

	const updated = await prisma.organization.findUniqueOrThrow({
		where: { id: organization.id },
		select: { name: true },
	});
	expect(updated.name).toBe(`${organization.name} Updated`);
	const { userIds, selectedUserIds, programAccesses } = await accessesOf(organization.id);
	expect(userIds).toEqual(expect.arrayContaining(selectedUserIds));
	expect(programAccesses).toEqual(expect.arrayContaining(expectedProgramAccesses));
});

test('admin organizations: deleting an organization removes it', async ({ page, form }) => {
	const organization = await createOrganization(`E2E Delete Organization ${Date.now()}`);

	await openOrganization(page, organization.name);
	await form.delete();

	expect(await prisma.organization.findUnique({ where: { id: organization.id }, select: { id: true } })).toBeNull();
});
