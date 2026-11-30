import { prisma } from '@/lib/database/prisma';
import type { Page } from '@playwright/test';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import { clickDataTableActionItem } from '../../../utils';

type NewContributor = { firstName: string; lastName: string; email: string; phone?: string };

const addContributor = async (page: Page, form: Form, { firstName, lastName, email, phone }: NewContributor) => {
	await page.goto('/portal/management/contributors');
	await clickDataTableActionItem(page, 'data-table-action-item-add-new-contributor');
	await form.select('referral', 'other');
	await form.fill({ 'contact.firstName': firstName, 'contact.lastName': lastName, 'contact.email': email });
	if (phone) {
		await form.fill({ 'contact.phone': phone });
	}
};

const openContributor = async (page: Page, search: string) => {
	await page.goto(`/portal/management/contributors?page=1&pageSize=10&search=${encodeURIComponent(search)}`);
	await page.getByRole('cell', { name: search }).click();
};

test('management contributors: adding a contributor saves it', async ({ page, form, firebase }) => {
	const email = `contributors.e2e.${Date.now()}@example.com`;
	await firebase.claim({ email });

	await addContributor(page, form, { firstName: 'Bruce', lastName: 'Wayne', email });
	await form.save();

	const created = await prisma.contributor.findFirstOrThrow({
		where: { contact: { email } },
		select: { referral: true, contact: { select: { firstName: true, lastName: true, email: true } } },
	});
	expect(created).toEqual({ referral: 'other', contact: { firstName: 'Bruce', lastName: 'Wayne', email } });
});

test('management contributors: an email in use is rejected', async ({ page, form }) => {
	await addContributor(page, form, { firstName: 'Duplicate', lastName: 'Email', email: 'power@portal.test' });

	await form.saveExpectingError('Error saving contributor: A contact with this email already exists.');
});

test('management contributors: a phone number in use is rejected', async ({ page, form }) => {
	const existingPhone = await prisma.phone.findFirstOrThrow({
		where: { contacts: { some: {} } },
		select: { number: true },
	});

	await addContributor(page, form, {
		firstName: 'Duplicate',
		lastName: 'Phone',
		email: `dup.phone.${Date.now()}@example.com`,
		phone: existingPhone.number,
	});

	await form.saveExpectingError('Error saving contributor: A contact with this phone number already exists.');
});

test('management contributors: clearing phone and address removes them', async ({ page, form }) => {
	const unique = Date.now();
	const firstName = `Edge-${unique}`;
	const phone = `+4179${String(unique).slice(-7)}`;
	const addressId = `e2e-contributor-address-${unique}`;

	const created = await prisma.contributor.create({
		data: {
			referral: 'other',
			account: { create: { firebaseAuthUserId: `e2e-contributor-uid-${unique}` } },
			contact: {
				create: {
					firstName,
					lastName: 'Contributor',
					email: `edge.contrib.${unique}@example.com`,
					phone: { create: { number: phone, hasWhatsApp: true } },
					address: { create: { id: addressId, street: 'Address Street', number: '10', city: 'Bern', zip: '3000' } },
				},
			},
		},
		select: { id: true },
	});

	await page.goto(`/portal/management/contributors?page=1&pageSize=10&search=${encodeURIComponent(firstName)}`);
	const editableRow = page.getByRole('row').filter({ hasText: firstName }).first();
	await expect(editableRow.getByTestId('action-cell-icon')).toBeVisible();
	await editableRow.getByRole('cell', { name: firstName }).click();
	await form.clear('contact.phone', 'contact.street', 'contact.number', 'contact.city', 'contact.zip');
	await form.save();

	const updated = await prisma.contributor.findUniqueOrThrow({
		where: { id: created.id },
		select: { contact: { select: { phoneId: true, addressId: true } } },
	});
	expect(updated.contact).toEqual({ phoneId: null, addressId: null });
	expect(await prisma.phone.findUnique({ where: { number: phone }, select: { id: true } })).toBeNull();
	expect(await prisma.address.findUnique({ where: { id: addressId }, select: { id: true } })).toBeNull();
});

test('management contributors: adding and editing a contributor syncs the Firebase user', async ({
	page,
	form,
	firebase,
}) => {
	const unique = Date.now();
	const initialEmail = `e2e.contributor.firebase.initial.${unique}@example.com`;
	const updatedEmail = `e2e.contributor.firebase.updated.${unique}@example.com`;
	await firebase.claim({ email: initialEmail }, { email: updatedEmail });

	await addContributor(page, form, { firstName: 'Firebase', lastName: 'Contributor', email: initialEmail });
	await form.save();
	expect((await firebase.user({ email: initialEmail }))?.displayName).toBe('Firebase Contributor');

	await openContributor(page, initialEmail);
	await form.fill({ 'contact.firstName': 'Updated', 'contact.lastName': 'Contributor', 'contact.email': updatedEmail });
	await form.save();

	expect(await firebase.user({ email: initialEmail })).toBeNull();
	expect((await firebase.user({ email: updatedEmail }))?.displayName).toBe('Updated Contributor');
});
