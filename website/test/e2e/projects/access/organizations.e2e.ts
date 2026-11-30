import { prisma } from '@/lib/database/prisma';
import type { Browser } from '@playwright/test';
import { storageStateOf, type Actor } from '../../setup/utils';
import { expect, test } from '../../test';

// `member` belongs to the Somaha organization, which only has access to its own program. `user` is an admin of
// Social Income, whose organizations operate the Sierra Leone core program.
const FOREIGN_PROGRAM_ID = 'program-si-core-sl';
const FOREIGN_CERTIFICATE_ID = 'donation-certificate-core-high-2024';

const pageAs = async (browser: Browser, actor: Actor) => {
	const context = await browser.newContext({ storageState: storageStateOf(actor) });

	return { page: await context.newPage(), close: () => context.close() };
};

const foreignRecipientName = async () => {
	const { contact } = await prisma.recipient.findFirstOrThrow({
		where: { programId: FOREIGN_PROGRAM_ID },
		orderBy: { id: 'asc' },
		select: { contact: { select: { firstName: true, lastName: true } } },
	});

	return contact;
};

test('access organizations: a program of another organization does not open', async ({ browser }) => {
	const { page, close } = await pageAs(browser, 'member');

	await page.goto(`/portal/programs/${FOREIGN_PROGRAM_ID}/overview`);
	await expect(page.getByText('Error loading the program')).toBeVisible();

	await close();
});

test('access organizations: recipients of other organizations stay hidden', async ({ browser }) => {
	const { firstName, lastName } = await foreignRecipientName();
	const search = `/portal/management/recipients?page=1&pageSize=10&search=${encodeURIComponent(firstName)}`;

	const admin = await pageAs(browser, 'user');
	await admin.page.goto(search);
	await expect(admin.page.getByRole('cell', { name: `${firstName} ${lastName}` }).first()).toBeVisible();
	await admin.close();

	const member = await pageAs(browser, 'member');
	await member.page.goto(search);
	await expect(member.page.getByTestId('data-table').filter({ visible: true })).toBeVisible();
	await expect(member.page.getByRole('cell', { name: `${firstName} ${lastName}` })).toHaveCount(0);
	await member.close();
});

test('access organizations: donation certificates of other organizations do not download', async ({ browser }) => {
	const url = `/api/portal/donation-certificates/${FOREIGN_CERTIFICATE_ID}`;

	// The emulator's Storage holds no PDFs: the admin passes the access check and then fails on the download
	const admin = await pageAs(browser, 'user');
	expect((await admin.page.request.get(url)).status()).not.toBe(404);
	await admin.close();

	const member = await pageAs(browser, 'member');
	expect((await member.page.request.get(url)).status()).toBe(404);
	await member.close();
});
