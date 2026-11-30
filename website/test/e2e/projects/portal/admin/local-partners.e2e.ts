import { prisma } from '@/lib/database/prisma';
import type { Page } from '@playwright/test';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import { clickDataTableActionItem, expectToHaveScreenshot } from '../../../utils';

type PartnerContact = { firstName: string; lastName: string; email: string };
type PartnerAddress = { id: string; street: string; number: string; city: string; zip: string };

const addLocalPartner = async (page: Page, form: Form, name: string, contact: PartnerContact) => {
	await page.goto('/portal/admin/local-partners');
	await clickDataTableActionItem(page, 'data-table-action-item-add-new-local-partner');
	await form.fill({
		name,
		slug: name,
		'contact.firstName': contact.firstName,
		'contact.lastName': contact.lastName,
		'contact.email': contact.email,
	});
};

const openLocalPartner = async (page: Page, name: string) => {
	await page.goto(`/portal/admin/local-partners?page=1&pageSize=10&search=${encodeURIComponent(name)}`);
	await page.getByRole('cell', { name }).click();
};

const createLocalPartner = (name: string, contact: PartnerContact & { phone?: string; address?: PartnerAddress }) =>
	prisma.localPartner.create({
		data: {
			name,
			slug: name,
			account: { create: { firebaseAuthUserId: `${name}-uid` } },
			contact: {
				create: {
					firstName: contact.firstName,
					lastName: contact.lastName,
					email: contact.email,
					phone: contact.phone ? { create: { number: contact.phone, hasWhatsApp: true } } : undefined,
					address: contact.address ? { create: contact.address } : undefined,
				},
			},
		},
		select: { id: true, contactId: true, accountId: true },
	});

test('admin local partners: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/local-partners?sortBy=name&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin local partners: search from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/local-partners?page=1&pageSize=10&sortBy=name&sortDirection=asc&search=Local%20Partner');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin local partners: sorting from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/local-partners?page=1&pageSize=10&sortBy=name&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin local partners: adding a local partner saves it', async ({ page, form, firebase }) => {
	const unique = Date.now();
	const name = `e2e-local-partner-${unique}`;
	const email = `e2e.local.partner.${unique}@example.com`;
	await firebase.claim({ email });

	await addLocalPartner(page, form, name, { firstName: 'E2E', lastName: 'Partner', email });
	await form.fill({ 'contact.phone': '+41791230001' });
	await form.save();

	const created = await prisma.localPartner.findUniqueOrThrow({
		where: { name },
		select: { slug: true, contact: { select: { email: true, phone: { select: { number: true } } } } },
	});
	expect(created).toEqual({ slug: name, contact: { email, phone: { number: '+41791230001' } } });
});

test('admin local partners: an email in use is rejected', async ({ page, form }) => {
	await addLocalPartner(page, form, `e2e-duplicate-email-${Date.now()}`, {
		firstName: 'Dup',
		lastName: 'Email',
		email: 'power@portal.test',
	});

	await form.saveExpectingError('A contact with this email already exists.');
});

test('admin local partners: clearing the phone number removes it', async ({ page, form }) => {
	const unique = Date.now();
	const name = `e2e-remove-phone-${unique}`;
	const phone = '+41791230002';
	const created = await createLocalPartner(name, {
		firstName: 'Phone',
		lastName: 'Removal',
		email: `e2e.remove.phone.${unique}@example.com`,
		phone,
	});

	await openLocalPartner(page, name);
	await form.clear('contact.phone');
	await form.save();

	const updated = await prisma.localPartner.findUniqueOrThrow({
		where: { id: created.id },
		select: { contact: { select: { phoneId: true } } },
	});
	expect(updated.contact.phoneId).toBeNull();
	expect(await prisma.phone.findUnique({ where: { number: phone }, select: { id: true } })).toBeNull();
});

test('admin local partners: clearing the address removes it', async ({ page, form }) => {
	const unique = Date.now();
	const name = `e2e-remove-address-${unique}`;
	const addressId = `e2e-local-partner-address-${unique}`;
	const created = await createLocalPartner(name, {
		firstName: 'Address',
		lastName: 'Removal',
		email: `e2e.remove.address.${unique}@example.com`,
		address: { id: addressId, street: 'Address Street', number: '7', city: 'Zurich', zip: '8000' },
	});

	await openLocalPartner(page, name);
	await form.clear('contact.street', 'contact.number', 'contact.city', 'contact.zip');
	await form.save();

	const updated = await prisma.localPartner.findUniqueOrThrow({
		where: { id: created.id },
		select: { contact: { select: { addressId: true } } },
	});
	expect(updated.contact.addressId).toBeNull();
	expect(await prisma.address.findUnique({ where: { id: addressId }, select: { id: true } })).toBeNull();
});

test('admin local partners: deleting a local partner removes its contact and account', async ({ page, form }) => {
	const unique = Date.now();
	const name = `e2e-delete-partner-${unique}`;
	const created = await createLocalPartner(name, {
		firstName: 'Delete',
		lastName: 'Me',
		email: `e2e.delete.partner.${unique}@example.com`,
	});

	await openLocalPartner(page, name);
	await form.delete();

	const remaining = await Promise.all([
		prisma.localPartner.findUnique({ where: { id: created.id }, select: { id: true } }),
		prisma.contact.findUnique({ where: { id: created.contactId }, select: { id: true } }),
		prisma.account.findUnique({ where: { id: created.accountId }, select: { id: true } }),
	]);
	expect(remaining).toEqual([null, null, null]);
});

test('admin local partners: adding, editing and deleting a local partner syncs the Firebase user', async ({
	page,
	form,
	firebase,
}) => {
	const unique = Date.now();
	const name = `e2e-firebase-partner-${unique}`;
	const initialEmail = `e2e.firebase.create.${unique}@example.com`;
	const updatedEmail = `e2e.firebase.updated.${unique}@example.com`;
	await firebase.claim({ email: initialEmail }, { email: updatedEmail });

	await addLocalPartner(page, form, name, { firstName: 'Firebase', lastName: 'Create', email: initialEmail });
	await form.save();
	expect((await prisma.localPartner.findUniqueOrThrow({ where: { name }, select: { slug: true } })).slug).toBe(name);
	expect((await firebase.user({ email: initialEmail }))?.displayName).toBe('Firebase Create');

	await openLocalPartner(page, name);
	await form.fill({ 'contact.firstName': 'Firebase', 'contact.lastName': 'Updated', 'contact.email': updatedEmail });
	await form.save();
	expect(await firebase.user({ email: initialEmail })).toBeNull();
	expect((await firebase.user({ email: updatedEmail }))?.displayName).toBe('Firebase Updated');

	await openLocalPartner(page, name);
	await form.delete();
	expect(await firebase.user({ email: updatedEmail })).toBeNull();
});
