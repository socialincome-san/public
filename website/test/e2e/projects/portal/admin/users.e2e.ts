import { prisma } from '@/lib/database/prisma';
import type { Page } from '@playwright/test';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import { clickDataTableActionItem, expectToHaveScreenshot } from '../../../utils';

type NewUser = { firstName: string; lastName: string; email: string; organizations: string[] };

const addUser = async (page: Page, form: Form, user: NewUser) => {
	await page.goto('/portal/admin/users');
	await clickDataTableActionItem(page, 'data-table-action-item-add-user');
	await form.fill({ firstName: user.firstName, lastName: user.lastName, email: user.email });
	await form.select('role', 'user');
	await form.selectMany('organizations', user.organizations);
};

const openUser = async (page: Page, email: string) => {
	await page.goto(`/portal/admin/users?page=1&pageSize=10&search=${encodeURIComponent(email)}`);
	await page.getByRole('cell', { name: email }).click();
};

const organizationNamesOf = async (email: string) => {
	const user = await prisma.user.findFirstOrThrow({
		where: { contact: { email } },
		select: { organizationAccesses: { select: { organization: { select: { name: true } } } } },
	});

	return user.organizationAccesses.map((access) => access.organization.name).sort();
};

test('admin users: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/users?sortBy=email&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin users: search from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/users?page=1&pageSize=10&sortBy=email&sortDirection=asc&search=power%40portal.test');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin users: sorting from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/users?page=1&pageSize=10&sortBy=role&sortDirection=desc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin users: shows and searches the Firebase auth user ID', async ({ page }) => {
	const email = 'power@portal.test';
	const { account } = await prisma.user.findFirstOrThrow({
		where: { contact: { email } },
		select: { account: { select: { firebaseAuthUserId: true } } },
	});
	const uid = account.firebaseAuthUserId;

	await page.goto('/portal/admin/users');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expect(page.getByTitle(uid, { exact: true })).toHaveCount(0);

	await page.getByTestId('data-table-columns-button').click();
	await page.getByTestId('data-table-column-firebaseAuthUserId-toggle').click();
	await page.keyboard.press('Escape');
	await expect(page.getByTitle(uid, { exact: true })).toBeVisible();

	await page.goto(`/portal/admin/users?page=1&pageSize=10&search=${encodeURIComponent(uid)}`);
	await expect(page.getByRole('cell', { name: email, exact: true })).toBeVisible();
});

test('admin users: adding a user creates the Firebase user', async ({ page, form, firebase }) => {
	const email = `e2e.user.create.${Date.now()}@example.com`;
	const organizations = ['Social Income GH', 'Social Income SL'];
	await firebase.claim({ email });

	await addUser(page, form, { firstName: 'E2E', lastName: 'User', email, organizations });
	await form.save();

	const created = await prisma.user.findFirstOrThrow({
		where: { contact: { email } },
		select: { activeOrganizationId: true, contact: { select: { firstName: true, lastName: true } } },
	});
	expect(created.contact).toEqual({ firstName: 'E2E', lastName: 'User' });
	expect(created.activeOrganizationId).not.toBeNull();
	expect(await organizationNamesOf(email)).toEqual(organizations);
	expect((await firebase.user({ email }))?.displayName).toBe('E2E User');
});

test('admin users: an email in use is rejected', async ({ page, form }) => {
	await addUser(page, form, {
		firstName: 'Dup',
		lastName: 'User',
		email: 'power@portal.test',
		organizations: ['Social Income SL'],
	});

	await form.saveExpectingError('A user with this email already exists.');
});

test('admin users: editing a user updates the Firebase user', async ({ page, form, firebase }) => {
	const unique = Date.now();
	const initialEmail = `e2e.user.firebase.initial.${unique}@example.com`;
	const updatedEmail = `e2e.user.firebase.updated.${unique}@example.com`;
	const updatedOrganizations = ['Social Income GH', 'Social Income LR'];
	await firebase.claim({ email: initialEmail }, { email: updatedEmail });

	await addUser(page, form, {
		firstName: 'Firebase',
		lastName: 'User',
		email: initialEmail,
		organizations: ['Social Income SL', 'Social Income GH'],
	});
	await form.save();
	expect((await firebase.user({ email: initialEmail }))?.displayName).toBe('Firebase User');

	await openUser(page, initialEmail);
	await form.fill({ firstName: 'Updated', email: updatedEmail });
	await form.selectMany('organizations', updatedOrganizations);
	await form.save();

	expect(await firebase.user({ email: initialEmail })).toBeNull();
	expect((await firebase.user({ email: updatedEmail }))?.displayName).toBe('Updated User');
	expect(await organizationNamesOf(updatedEmail)).toEqual(updatedOrganizations);
});

test('admin users: deleting a user removes the Firebase user', async ({ page, form, firebase }) => {
	const email = `e2e.user.delete.${Date.now()}@example.com`;
	await firebase.claim({ email });

	await addUser(page, form, { firstName: 'Delete', lastName: 'Me', email, organizations: ['Social Income SL'] });
	await form.save();
	expect(await firebase.user({ email })).not.toBeNull();

	await openUser(page, email);
	await form.delete();

	expect(await prisma.user.findFirst({ where: { contact: { email } }, select: { id: true } })).toBeNull();
	expect(await firebase.user({ email })).toBeNull();
});
