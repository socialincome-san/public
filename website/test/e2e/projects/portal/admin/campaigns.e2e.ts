import { prisma } from '@/lib/database/prisma';
import { expectNoA11yViolations } from '../../../a11y';
import { expect, test } from '../../../test';
import { shownCampaignTitle } from '../../../utils';

test('admin campaigns: lists campaigns of all programs with author and amount raised', async ({ page }) => {
	const author = await prisma.contributor.findFirstOrThrow({
		where: { contact: { email: { not: null } } },
		select: { id: true, contact: { select: { email: true } } },
	});
	// The active organization owns this program but does not operate it
	const campaignId = 'campaign-si-health-lr-default';
	const { _sum } = await prisma.contribution.aggregate({
		where: { campaignId, status: 'succeeded' },
		_sum: { amountChf: true },
	});
	const campaign = await prisma.campaign.update({
		where: { id: campaignId },
		data: { contributorId: author.id, additionalAmountChf: 12_345.5 - Number(_sum.amountChf ?? 0) },
		select: { slug: true, subscriptions: { select: { contributor: { select: { contact: { select: { email: true } } } } } } },
	});
	const title = shownCampaignTitle(campaign.slug);

	await page.goto(`/portal/management/campaigns?page=1&pageSize=10&search=${encodeURIComponent(title)}`);
	await expect(page).toHaveURL(/\/portal\/admin\/campaigns\?/);
	const row = page.getByRole('row').filter({ hasText: title });
	await expect(row.getByRole('cell').first().getByRole('img')).toBeVisible();
	await expect(row).toContainText(author.contact.email ?? '');
	await expect(row).toContainText(/CHF\s12.345\.50/);

	await expectNoA11yViolations(page);

	await row.click();
	const dialog = page.getByRole('dialog');
	await dialog.getByRole('tab', { name: 'Subscriptions' }).click();
	const subscriptionRows = dialog.getByTestId('data-table').filter({ visible: true }).locator('tbody tr');
	await expect(subscriptionRows).toHaveCount(campaign.subscriptions.length);
	for (const { contributor } of campaign.subscriptions) {
		await expect(subscriptionRows.filter({ hasText: contributor?.contact.email ?? '' })).toBeVisible();
	}
});

test('admin campaigns: sorts by the amount raised from the column header', async ({ page }) => {
	await page.goto('/portal/admin/campaigns?page=1&pageSize=50');
	const table = page.getByTestId('data-table').filter({ visible: true });
	const amounts = async () =>
		(await table.locator('tbody tr').filter({ hasText: 'CHF' }).allInnerTexts()).map((text) =>
			Number(/CHF\s([\d'’.]+)/.exec(text)?.[1].replace(/['’]/g, '')),
		);

	const header = table.getByRole('columnheader', { name: 'Raised' }).getByRole('button');
	await header.click();
	await expect(page).toHaveURL(/sortBy=amountCollected/);
	const isDescending = new URL(page.url()).searchParams.get('sortDirection') === 'desc';
	const direction = isDescending ? -1 : 1;
	await expect
		.poll(async () => {
			const values = await amounts();

			return (
				values.length > 1 && values.every((value, index) => index === 0 || direction * (value - values[index - 1]) >= 0)
			);
		})
		.toBe(true);
});

test('admin campaigns: filters by country', async ({ page }) => {
	await page.goto('/portal/admin/campaigns?page=1&pageSize=50');
	const rows = page.getByTestId('data-table').filter({ visible: true }).locator('tbody tr');
	await page.getByTestId('data-table-filters-button').filter({ visible: true }).click();
	await page.getByRole('combobox').filter({ hasText: 'All countries' }).click();
	await page.getByRole('option', { name: 'Ghana' }).click();

	await expect(page).toHaveURL(/country=GH/);
	await expect(rows).toHaveCount(await prisma.campaign.count({ where: { program: { country: { isoCode: 'GH' } } } }));
	await expect(rows.first()).toContainText('gh-default-campaign');
});
