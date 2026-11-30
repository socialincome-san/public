import { prisma } from '@/lib/database/prisma';
import type { Page } from '@playwright/test';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import { clickDataTableActionItem, getCandidateByName } from '../../../utils';

const LOCAL_PARTNER_NAME = 'Local Partner SL Operations';

// Generated phone numbers start with +23279, which no other file uses: the Firebase emulators are shared by all workers
const PAYMENT_PHONE_ONE = '+23277000111';
const PAYMENT_PHONE_TWO = '+23277000112';
const CSV_CANDIDATES = [
	{
		firstName: 'Diana',
		lastName: 'Prince',
		localPartnerName: 'Local Partner SL Operations',
		contactPhone: '+23277000901',
		paymentPhone: '+23277000911',
		dateOfBirth: '1991-04-21',
		gender: 'female',
		paymentInformationCode: 'CSV-CANDIDATE-001',
	},
	{
		firstName: 'Barry',
		lastName: 'Allen',
		localPartnerName: 'Local Partner SL Operations',
		contactPhone: '',
		paymentPhone: '',
		dateOfBirth: '',
		gender: '',
		paymentInformationCode: '',
	},
];

const addCandidate = async (page: Page, form: Form, values: Record<string, string>) => {
	await page.goto('/portal/admin/candidates');
	await clickDataTableActionItem(page, 'data-table-action-item-add-new-candidate');
	await form.select('localPartner', LOCAL_PARTNER_NAME);
	await form.fill(values);
};

const openCandidate = async (page: Page, firstName: string, lastName: string) => {
	await page.goto(`/portal/admin/candidates?page=1&pageSize=10&search=${encodeURIComponent(firstName)}`);
	await page.getByRole('cell', { name: `${firstName} ${lastName}` }).click();
};

const uploadCsv = async (page: Page, file: string) => {
	await page.goto('/portal/admin/candidates');
	await clickDataTableActionItem(page, 'data-table-action-item-upload-csv');
	await page.getByTestId('csv-dropzone-input').setInputFiles(`./test/e2e/projects/portal/admin/${file}`);
	await page.getByTestId('import-button').click();
};

test('admin candidates: adding a candidate saves the local partner', async ({ page, form }) => {
	await addCandidate(page, form, { 'contact.firstName': 'Clark', 'contact.lastName': 'Kent' });
	await form.save();

	expect((await getCandidateByName('Clark', 'Kent'))?.localPartner).toEqual({ name: LOCAL_PARTNER_NAME });
});

test('admin candidates: an email in use is rejected', async ({ page, form }) => {
	const { email } = await prisma.contact.findFirstOrThrow({
		where: { email: { not: null } },
		select: { email: true },
	});

	await addCandidate(page, form, {
		'contact.firstName': 'Duplicate',
		'contact.lastName': 'Email',
		'contact.email': email ?? '',
	});

	await form.saveExpectingError('A contact with this email already exists.');
});

test('admin candidates: changing the payment phone moves the Firebase user', async ({ page, form, firebase }) => {
	await firebase.claim({ phone: PAYMENT_PHONE_ONE }, { phone: PAYMENT_PHONE_TWO });
	const { contact } = await prisma.recipient.findFirstOrThrow({
		where: { programId: null },
		select: { contact: { select: { firstName: true, lastName: true } } },
	});

	await openCandidate(page, contact.firstName, contact.lastName);
	await form.fill({ 'paymentInformation.phone': PAYMENT_PHONE_ONE });
	await form.save();
	expect(await firebase.user({ phone: PAYMENT_PHONE_ONE })).not.toBeNull();

	await openCandidate(page, contact.firstName, contact.lastName);
	await form.fill({ 'paymentInformation.phone': PAYMENT_PHONE_TWO });
	await form.save();
	expect(await firebase.user({ phone: PAYMENT_PHONE_TWO })).not.toBeNull();
	expect(await firebase.user({ phone: PAYMENT_PHONE_ONE })).toBeNull();
});

test('admin candidates: adding a candidate with a payment phone creates the Firebase user', async ({
	page,
	form,
	firebase,
}) => {
	const unique = Date.now();
	const firstName = `Candidate-${unique}`;
	const lastName = 'Firebase';
	const phone = `+23279${String(unique).slice(-6)}`;
	await firebase.claim({ phone });

	await addCandidate(page, form, {
		'contact.firstName': firstName,
		'contact.lastName': lastName,
		'paymentInformation.phone': phone,
	});
	await form.save();

	expect(await firebase.user({ phone })).not.toBeNull();
	expect((await getCandidateByName(firstName, lastName))?.paymentInformation?.phone).toEqual({ number: phone });
});

test('admin candidates: deleting a candidate removes the Firebase user', async ({ page, form, firebase }) => {
	const unique = Date.now();
	const firstName = `Delete-${unique}`;
	const lastName = 'Candidate';
	const phone = `+23279${String(unique).slice(-6)}`;

	await firebase.createUser({ phone });

	const { id: localPartnerId } = await prisma.localPartner.findFirstOrThrow({ select: { id: true } });
	await prisma.recipient.create({
		data: {
			localPartner: { connect: { id: localPartnerId } },
			contact: { create: { firstName, lastName, email: `candidate.delete.${unique}@example.com` } },
			paymentInformation: { create: { phone: { create: { number: phone, hasWhatsApp: false } } } },
		},
	});
	expect(await firebase.user({ phone })).not.toBeNull();

	await openCandidate(page, firstName, lastName);
	await form.delete();

	expect(await getCandidateByName(firstName, lastName)).toBeNull();
	expect(await firebase.user({ phone })).toBeNull();
});

test('admin candidates: clearing the contact phone and address deletes them', async ({ page, form }) => {
	const unique = Date.now();
	const firstName = `Edge-${unique}`;
	const { id: localPartnerId } = await prisma.localPartner.findFirstOrThrow({ select: { id: true } });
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
			contact: {
				create: {
					firstName,
					lastName: 'Candidate',
					email: `edge.candidate.${unique}@example.com`,
					phone: { connect: { id: phone.id } },
					address: { connect: { id: address.id } },
				},
			},
		},
		select: { id: true },
	});

	await page.goto(`/portal/admin/candidates?page=1&pageSize=10&search=${encodeURIComponent(firstName)}`);
	await page.getByRole('cell', { name: firstName }).click();
	await form.clear('contact.phone', 'contact.street', 'contact.number', 'contact.city', 'contact.zip');
	await form.select('contact.language', 'en');
	await form.save();

	const updated = await prisma.recipient.findUniqueOrThrow({
		where: { id },
		select: { contact: { select: { phoneId: true, addressId: true } } },
	});
	expect(updated.contact).toEqual({ phoneId: null, addressId: null });
	expect(await prisma.phone.findUnique({ where: { id: phone.id }, select: { id: true } })).toBeNull();
	expect(await prisma.address.findUnique({ where: { id: address.id }, select: { id: true } })).toBeNull();
});

test('admin candidates: CSV upload imports all rows', async ({ page, firebase }) => {
	await firebase.claim(...CSV_CANDIDATES.flatMap(({ paymentPhone }) => (paymentPhone ? [{ phone: paymentPhone }] : [])));

	await uploadCsv(page, 'upload-example.csv');
	await expect(page.getByText('Successfully imported 2 items.')).toBeVisible();

	for (const expected of CSV_CANDIDATES) {
		const { localPartner, contact, paymentInformation } = await prisma.recipient.findFirstOrThrow({
			where: { programId: null, contact: { firstName: expected.firstName, lastName: expected.lastName } },
			select: {
				localPartner: { select: { name: true } },
				contact: { select: { phone: { select: { number: true } }, dateOfBirth: true, gender: true } },
				paymentInformation: { select: { code: true, phone: { select: { number: true } } } },
			},
		});
		expect({
			firstName: expected.firstName,
			lastName: expected.lastName,
			localPartnerName: localPartner.name,
			contactPhone: contact.phone?.number ?? '',
			paymentPhone: paymentInformation?.phone?.number ?? '',
			dateOfBirth: contact.dateOfBirth?.toISOString().slice(0, 10) ?? '',
			gender: contact.gender ?? '',
			paymentInformationCode: paymentInformation?.code ?? '',
		}).toEqual(expected);
	}
});

test('admin candidates: CSV upload with an invalid gender is rejected', async ({ page }) => {
	await uploadCsv(page, 'upload-invalid-gender.csv');
	await expect(page.getByText('CSV contains invalid candidate data')).toBeVisible();

	expect(await getCandidateByName('Hal', 'Jordan')).toBeNull();
});

test('admin candidates: CSV upload without a local partner is rejected', async ({ page }) => {
	await uploadCsv(page, 'upload-missing-local-partner-id.csv');
	await expect(page.getByText('CSV contains invalid candidate data')).toBeVisible();

	expect(await getCandidateByName('Arthur', 'Curry')).toBeNull();
});

test('admin candidates: CSV upload with a contact phone in use is rejected', async ({ page }) => {
	await uploadCsv(page, 'upload-duplicate-contact-phone.csv');
	await expect(page.getByText('CSV contains invalid candidate data')).toBeVisible();

	expect(await getCandidateByName('Victor', 'Stone')).toBeNull();
});
