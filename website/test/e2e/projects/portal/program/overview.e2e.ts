import { prisma } from '@/lib/database/prisma';
import { type Page } from '@playwright/test';
import { expect, test } from '../../../test';
import { expectToHaveScreenshot } from '../../../utils';

const openProgramSettingsDialog = async (page: Page, programId = 'program-si-core-sl') => {
	await page.goto(`/portal/programs/${programId}/overview`);
	await page.getByRole('button', { name: 'Program settings' }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toBeVisible();

	return dialog;
};

test('program overview: a program ready for payout matches screenshot', async ({ page }) => {
	await page.goto('/portal/programs/program-si-core-sl/overview');
	await expectToHaveScreenshot(page);
});

test('program overview: a program not ready for payout matches screenshot', async ({ page }) => {
	await page.goto('/portal/programs/program-si-education-sl/overview');
	await expectToHaveScreenshot(page);
});

test('program overview: the settings dialog saves all editable values', async ({ page, form }) => {
	const values = { name: 'Program One Updated E2E', programDurationInMonths: '24', payoutPerInterval: '77' };

	await openProgramSettingsDialog(page);
	await form.fill({ name: values.name });
	await form.select('country', 'Angola (AOA)');
	await form.fill({
		programDurationInMonths: values.programDurationInMonths,
		payoutPerInterval: values.payoutPerInterval,
	});
	await form.field('coveredByReserves').getByRole('switch').click();
	await form.select('payoutInterval', 'Quarterly');
	await form.selectMany('targetFocuses', ['poverty']);
	await form.selectMany('targetProfiles', ['female']);
	await form.selectMany('ownerOrganizations', ['Social Income GH']);
	await form.selectMany('operatorOrganizations', ['Social Income SL']);
	await form.save();

	await openProgramSettingsDialog(page);
	for (const [name, value] of Object.entries(values)) {
		await expect(form.field(name).locator('input')).toHaveValue(value);
	}
	await expect(form.field('country')).toContainText('Angola');
	await expect(form.field('coveredByReserves').getByRole('switch')).toHaveAttribute('aria-checked', 'true');
	await expect(form.field('payoutInterval')).toContainText('Quarterly');
	await expect(form.field('targetFocuses')).toContainText('poverty');
	await expect(form.field('targetProfiles')).toContainText('female');
	await expect(form.field('ownerOrganizations')).toContainText('Social Income GH');
	await expect(form.field('operatorOrganizations')).toContainText('Social Income SL');

	await expectToHaveScreenshot(page);
});

test('program overview: the settings dialog shows owner and operator to an owner-only organization', async ({
	page,
	form,
}) => {
	const programId = 'program-si-core-sl';
	const accessOf = (permission: 'owner' | 'operator') =>
		prisma.programAccess.findFirstOrThrow({
			where: { programId, permission },
			select: { organizationId: true, organization: { select: { name: true } } },
		});
	const ownerAccess = await accessOf('owner');
	const operatorAccess = await accessOf('operator');
	const portalUser = await prisma.user.findFirstOrThrow({
		where: { contact: { email: 'power@portal.test' } },
		select: { id: true },
	});
	await prisma.user.update({
		where: { id: portalUser.id },
		data: { activeOrganizationId: ownerAccess.organizationId },
	});

	const dialog = await openProgramSettingsDialog(page, programId);

	await expect(dialog.getByRole('heading', { name: 'View program settings' })).toBeVisible();
	await expect(form.field('ownerOrganizations')).toContainText(ownerAccess.organization.name);
	await expect(form.field('operatorOrganizations')).toContainText(operatorAccess.organization.name);
});

test('program overview: deleting a new program redirects to the portal', async ({ page }) => {
	await page.goto('/portal');
	await page.getByTestId('create-program-modal-trigger').click();

	await page.getByTestId('radio-card-country-sierra-leone').click();
	await page.getByRole('button', { name: 'Continue' }).click();
	await page.getByTestId('radio-card-targeted').click();
	await page.getByTestId('pill-multi-select-focus-poverty').click();
	await page.getByTestId('pill-multi-select-focus-health').click();
	await page.getByTestId('pill-multi-select-female').click();
	await expect(page.getByText(/recipients match the selected country and filters/i)).toBeVisible();
	await page.getByRole('button', { name: 'Continue' }).click();
	await page.getByRole('button', { name: 'Continue' }).click();

	await expect(page.getByText('Great! You initiated a new program')).toBeVisible();

	const createdProgramId = new URL(page.url()).pathname.split('/')[3];
	expect(createdProgramId).toBeTruthy();

	const dialog = await openProgramSettingsDialog(page, createdProgramId);
	await dialog.getByRole('button', { name: 'Delete' }).click();
	await page.getByRole('button', { name: 'Delete permanently' }).click();

	await expect(page).toHaveURL('/portal');
});
