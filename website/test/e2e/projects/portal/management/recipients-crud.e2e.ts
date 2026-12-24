import { prisma } from '@/lib/database/prisma';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import {
	assertContactExistsByEmail,
	clickDataTableActionItem,
	getRecipientIdByName,
	getRecipientProgramAndLocalPartnerByName,
} from '../../../utils';

const ADD_RECIPIENT = {
	firstName: 'Tony',
	lastName: 'Stark',
	programName: 'Sierra Leone Unconditional',
	localPartnerName: 'Local Partner SL Operations',
};

const EDIT_RECIPIENT = {
	firstName: 'Peter',
	lastName: 'Parker',
	successorName: 'May Parker',
	callingName: 'Spidey',
	email: 'peter.parker@example.com',
	language: 'en',
	profession: 'Photographer',
	gender: 'female',
	programName: 'Skills to Stability',
	localPartnerName: 'Local Partner SL Operations',
	phone: '+666666666',
	paymentProvider: 'Orange Money',
	paymentCode: 'OM123456',
	country: 'Sierra Leone',
};

const EXISTING_RECIPIENT = {
	firstName: 'recipient_sl_core_active',
	lastName: 'recipient_active',
	paymentPhone: '+23231000001',
};

const SUSPENDED_RECIPIENT_ID = 'recipient-core-sl-suspended';

const CSV_RECIPIENTS = [
	{
		firstName: 'Bruce',
		lastName: 'Banner',
		programName: 'Sierra Leone Unconditional',
		localPartnerName: 'Local Partner SL Operations',
		contactPhone: '+23277000801',
		paymentPhone: '+23277000811',
		dateOfBirth: '1991-04-21',
		gender: 'male',
		paymentInformationCode: 'CSV-RECIPIENT-001',
	},
	{
		firstName: 'Natasha',
		lastName: 'Romanoff',
		programName: 'Sierra Leone Unconditional',
		localPartnerName: 'Local Partner SL Operations',
		contactPhone: '',
		paymentPhone: '',
		dateOfBirth: '',
		gender: '',
		paymentInformationCode: '',
	},
	{
		firstName: 'Clint',
		lastName: 'Barton',
		programName: 'Skills to Stability',
		localPartnerName: 'Local Partner SL Operations',
		contactPhone: '+23277000803',
		paymentPhone: '+23277000813',
		dateOfBirth: '1988-08-14',
		gender: 'private',
		paymentInformationCode: 'CSV-RECIPIENT-003',
	},
];

const buildUnusedPaymentPhoneNumbers = async () => {
	const phones: string[] = [];
	let counter = Date.now() % 100000;

	while (phones.length < 2) {
		counter += 1;
		// Its own prefix: the Firebase emulators are shared with other files' tests
		const nextPhone = `+23278${String(counter).padStart(6, '0')}`;
		const existing = await prisma.phone.findUnique({ where: { number: nextPhone }, select: { id: true } });
		if (!existing) {
			phones.push(nextPhone);
		}
	}

	return { first: phones[0], second: phones[1] };
};

const addRecipient = async (page: Page, form: Form, values: Record<string, string>) => {
	await page.goto('/portal/management/recipients');
	await clickDataTableActionItem(page, 'data-table-action-item-add-new-recipient-manually');
	await form.select('program', ADD_RECIPIENT.programName);
	await form.select('localPartner', ADD_RECIPIENT.localPartnerName);
	await form.fill(values);
};

const openRecipient = async (page: Page, firstName: string) => {
	await page.goto(`/portal/management/recipients?page=1&pageSize=10&search=${encodeURIComponent(firstName)}`);
	await page.getByRole('cell').filter({ hasText: firstName }).click();
};

const uploadCsv = async (page: Page, file: string) => {
	await page.goto('/portal/management/recipients');
	await clickDataTableActionItem(page, 'data-table-action-item-upload-csv');
	await page.getByTestId('csv-dropzone-input').setInputFiles(`./test/e2e/projects/portal/management/${file}`);
	await page.getByTestId('import-button').click();
};

test('management recipients: adding a recipient saves program and local partner', async ({ page, form }) => {
	await assertContactExistsByEmail('power@portal.test');

	await addRecipient(page, form, {
		'contact.firstName': ADD_RECIPIENT.firstName,
		'contact.lastName': ADD_RECIPIENT.lastName,
	});
	await form.save();

	expect(await getRecipientProgramAndLocalPartnerByName(ADD_RECIPIENT.firstName, ADD_RECIPIENT.lastName)).toEqual({
		program: { name: ADD_RECIPIENT.programName },
		localPartner: { name: ADD_RECIPIENT.localPartnerName },
	});
});

test('management recipients: adding a recipient with a payment phone creates the Firebase user', async ({
	page,
	form,
	firebase,
}) => {
	const { first: phone } = await buildUnusedPaymentPhoneNumbers();
	await firebase.claim({ phone });

	await addRecipient(page, form, {
		'contact.firstName': `Firebase-${Date.now()}`,
		'contact.lastName': 'Recipient',
		'paymentInformation.phone': phone,
	});
	await form.save();

	expect(await firebase.user({ phone })).not.toBeNull();
});

test('management recipients: editing a recipient updates it and its Firebase user', async ({ page, form, firebase }) => {
	await firebase.claim({ phone: EDIT_RECIPIENT.phone });
	await firebase.keepSeeded({ phone: EXISTING_RECIPIENT.paymentPhone });

	await openRecipient(page, EXISTING_RECIPIENT.firstName);

	await form.field('startDate').getByTestId('date-picker-button').click();
	await page.getByLabel('Choose the Month').selectOption('2');
	await page.getByLabel('Choose the Year').selectOption('2020');
	await page.getByRole('button', { name: 'Thursday, March 12th,' }).click();
	await form.fill({ successorName: EDIT_RECIPIENT.successorName });
	await form.field('termsAccepted').locator('button').click();
	await form.select('program', EDIT_RECIPIENT.programName);
	await form.select('localPartner', EDIT_RECIPIENT.localPartnerName);
	await form.select('paymentInformation.provider', EDIT_RECIPIENT.paymentProvider);
	await form.fill({
		'paymentInformation.code': EDIT_RECIPIENT.paymentCode,
		'paymentInformation.phone': EDIT_RECIPIENT.phone,
		'contact.firstName': EDIT_RECIPIENT.firstName,
		'contact.lastName': EDIT_RECIPIENT.lastName,
		'contact.callingName': EDIT_RECIPIENT.callingName,
		'contact.email': EDIT_RECIPIENT.email,
	});
	await form.select('contact.language', EDIT_RECIPIENT.language);
	await form.field('contact.dateOfBirth').getByTestId('date-picker-button').click();
	await page.getByLabel('Choose the Year').selectOption('1996');
	await page.getByLabel('Choose the Month').selectOption('2');
	await page.getByRole('button', { name: 'Tuesday, March 12th,' }).click();
	await form.fill({ 'contact.profession': EDIT_RECIPIENT.profession });
	await form.select('contact.gender', EDIT_RECIPIENT.gender);
	await form.fill({
		'contact.street': 'Main Street',
		'contact.number': '42',
		'contact.city': 'Freetown',
		'contact.zip': '1000',
	});
	await form.select('contact.country', EDIT_RECIPIENT.country);
	await form.save();

	expect(await getRecipientProgramAndLocalPartnerByName(EDIT_RECIPIENT.firstName, EDIT_RECIPIENT.lastName)).toEqual({
		program: { name: EDIT_RECIPIENT.programName },
		localPartner: { name: EDIT_RECIPIENT.localPartnerName },
	});
	expect(await firebase.user({ phone: EDIT_RECIPIENT.phone })).not.toBeNull();
});

test('management recipients: an email in use is rejected', async ({ page, form }) => {
	const { email } = await prisma.contact.findFirstOrThrow({
		where: { email: { not: null } },
		select: { email: true },
	});

	await addRecipient(page, form, {
		'contact.firstName': 'Duplicate',
		'contact.lastName': 'Recipient',
		'contact.email': email ?? '',
	});

	await form.saveExpectingError('A contact with this email already exists.');
});

test('management recipients: a payment code in use is rejected', async ({ page, form }) => {
	const { code } = await prisma.paymentInformation.findFirstOrThrow({
		where: { code: { not: null } },
		select: { code: true },
	});

	await addRecipient(page, form, {
		'contact.firstName': 'Duplicate',
		'contact.lastName': 'PaymentCode',
		'paymentInformation.code': code ?? '',
	});

	await form.saveExpectingError('A payment code with this value already exists.');
});

test('management recipients: clearing the contact phone and address deletes them', async ({ page, form }) => {
	const unique = Date.now();
	const firstName = `Edge-${unique}`;
	const { id: localPartnerId } = await prisma.localPartner.findFirstOrThrow({ select: { id: true } });
	const { id: programId } = await prisma.program.findFirstOrThrow({ select: { id: true } });
	const phone = await prisma.phone.create({
		data: { number: `+23277${String(unique).slice(-6)}`, hasWhatsApp: false },
		select: { id: true },
	});
	const address = await prisma.address.create({
		data: { street: 'Edge Street', number: '12', city: 'Freetown', zip: '1000' },
		select: { id: true },
	});
	const { id } = await prisma.recipient.create({
		data: {
			localPartner: { connect: { id: localPartnerId } },
			program: { connect: { id: programId } },
			contact: {
				create: {
					firstName,
					lastName: 'Recipient',
					email: `edge.recipient.${unique}@example.com`,
					phone: { connect: { id: phone.id } },
					address: { connect: { id: address.id } },
				},
			},
		},
		select: { id: true },
	});

	await openRecipient(page, firstName);
	await form.clear('contact.phone', 'contact.street', 'contact.number', 'contact.city', 'contact.zip');
	await form.save();

	const updated = await prisma.recipient.findUniqueOrThrow({
		where: { id },
		select: { contact: { select: { phoneId: true, addressId: true } } },
	});
	expect(updated.contact).toEqual({ phoneId: null, addressId: null });
	expect(await prisma.phone.findUnique({ where: { id: phone.id }, select: { id: true } })).toBeNull();
	expect(await prisma.address.findUnique({ where: { id: address.id }, select: { id: true } })).toBeNull();
});

test('management recipients: clearing the suspension date saves it', async ({ page, form }) => {
	const before = await prisma.recipient.findUniqueOrThrow({
		where: { id: SUSPENDED_RECIPIENT_ID },
		select: { suspendedAt: true, contact: { select: { firstName: true } } },
	});
	expect(before.suspendedAt).not.toBeNull();

	await openRecipient(page, before.contact.firstName);

	const suspendedAt = form.field('suspendedAt');
	const datePickerButton = suspendedAt.getByTestId('date-picker-button');
	await expect(suspendedAt.getByTestId('date-field-clear')).toBeVisible();
	await expect(datePickerButton).not.toHaveText('Select date');

	await suspendedAt.getByTestId('date-field-clear').click();
	await expect(suspendedAt.getByTestId('date-field-clear')).toHaveCount(0);
	await expect(datePickerButton).toHaveText('Select date');
	await form.save();

	const updated = await prisma.recipient.findUniqueOrThrow({
		where: { id: SUSPENDED_RECIPIENT_ID },
		select: { suspendedAt: true },
	});
	expect(updated.suspendedAt).toBeNull();
});

test('management recipients: changing the payment phone moves the Firebase user', async ({ page, form, firebase }) => {
	const { first, second } = await buildUnusedPaymentPhoneNumbers();
	const existing = await prisma.recipient.findFirstOrThrow({
		where: { contact: { firstName: EXISTING_RECIPIENT.firstName, lastName: EXISTING_RECIPIENT.lastName } },
		select: { paymentInformation: { select: { phone: { select: { number: true } } } } },
	});
	expect(existing).toEqual({ paymentInformation: { phone: { number: EXISTING_RECIPIENT.paymentPhone } } });

	await firebase.claim({ phone: first }, { phone: second });
	await firebase.keepSeeded({ phone: EXISTING_RECIPIENT.paymentPhone });

	await openRecipient(page, EXISTING_RECIPIENT.firstName);
	await form.fill({ 'paymentInformation.phone': first });
	await form.save();
	expect(await firebase.user({ phone: first })).not.toBeNull();

	await openRecipient(page, EXISTING_RECIPIENT.firstName);
	await form.fill({ 'paymentInformation.phone': second });
	await form.save();
	expect(await firebase.user({ phone: second })).not.toBeNull();
	expect(await firebase.user({ phone: first })).toBeNull();
});

test('management recipients: deleting a recipient removes the Firebase user', async ({ page, form, firebase }) => {
	const unique = Date.now();
	const firstName = `delete_recipient_${unique}`;
	const lastName = 'recipient_delete';
	const { first: phone } = await buildUnusedPaymentPhoneNumbers();

	await firebase.createUser({ phone });

	await prisma.recipient.create({
		data: {
			localPartner: { connect: { id: 'local-partner-sl-1' } },
			program: { connect: { id: 'program-si-core-sl' } },
			startDate: new Date('2024-10-01T00:00:00.000Z'),
			termsAccepted: true,
			contact: {
				create: {
					firstName,
					lastName,
					callingName: firstName,
					email: `delete.recipient.${unique}@recipient.test`,
					language: 'kri',
				},
			},
			paymentInformation: {
				create: {
					mobileMoneyProvider: { connect: { id: 'mobile-money-provider-id-1' } },
					code: `PI-DELETE-${unique}`,
					phone: { create: { number: phone, hasWhatsApp: false } },
				},
			},
		},
	});
	expect(await firebase.user({ phone })).not.toBeNull();

	await openRecipient(page, firstName);
	await form.delete();

	expect(await getRecipientIdByName(firstName, lastName)).toBeNull();
	expect(await firebase.user({ phone })).toBeNull();
});

test('management recipients: CSV upload imports all rows', async ({ page, firebase }) => {
	await firebase.claim(...CSV_RECIPIENTS.flatMap(({ paymentPhone }) => (paymentPhone ? [{ phone: paymentPhone }] : [])));

	await uploadCsv(page, 'upload-example.csv');
	await expect(page.getByText('Successfully imported 3 items.')).toBeVisible();

	for (const expected of CSV_RECIPIENTS) {
		const { program, localPartner, contact, paymentInformation } = await prisma.recipient.findFirstOrThrow({
			where: { contact: { firstName: expected.firstName, lastName: expected.lastName } },
			select: {
				program: { select: { name: true } },
				localPartner: { select: { name: true } },
				contact: { select: { phone: { select: { number: true } }, dateOfBirth: true, gender: true } },
				paymentInformation: { select: { code: true, phone: { select: { number: true } } } },
			},
		});
		expect({
			firstName: expected.firstName,
			lastName: expected.lastName,
			programName: program?.name,
			localPartnerName: localPartner.name,
			contactPhone: contact.phone?.number ?? '',
			paymentPhone: paymentInformation?.phone?.number ?? '',
			dateOfBirth: contact.dateOfBirth?.toISOString().slice(0, 10) ?? '',
			gender: contact.gender ?? '',
			paymentInformationCode: paymentInformation?.code ?? '',
		}).toEqual(expected);
	}
});

test('management recipients: CSV upload with an invalid date of birth is rejected', async ({ page }) => {
	await uploadCsv(page, 'upload-invalid-date-of-birth.csv');
	await expect(page.getByText('CSV contains invalid recipient data')).toBeVisible();

	expect(await getRecipientIdByName('Wanda', 'Maximoff')).toBeNull();
});

test('management recipients: CSV upload without a program is rejected', async ({ page }) => {
	await uploadCsv(page, 'upload-missing-program-id.csv');
	await expect(page.getByText('CSV contains invalid recipient data')).toBeVisible();

	expect(await getRecipientIdByName('Steve', 'Rogers')).toBeNull();
});

test('management recipients: CSV export matches snapshot', async ({ page }, testInfo) => {
	await page.goto('/portal/management/recipients');

	const downloadPromise = page.waitForEvent('download');
	await clickDataTableActionItem(page, 'data-table-action-item-download-csv');
	const download = await downloadPromise;

	expect(download.suggestedFilename()).toMatch(/^recipients-export-\d{4}-\d{2}-\d{2}\.csv$/);

	// The browser may run in Docker, where the download has no local path
	const downloadPath = testInfo.outputPath(download.suggestedFilename());
	await download.saveAs(downloadPath);

	expect(await readFile(downloadPath, 'utf8')).toMatchSnapshot('recipients-export.csv');
});
