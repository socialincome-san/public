import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../../test';
import { shownCampaignTitle } from '../../../utils';

const titleOf = async (id: string) =>
	shownCampaignTitle((await prisma.campaign.findUniqueOrThrow({ where: { id }, select: { slug: true } })).slug);

test('management campaigns: lists campaigns of the active organization', async ({ page }) => {
	const title = await titleOf('campaign-si-core-sl-default');

	await page.goto(`/portal/management/campaigns?page=1&pageSize=10&search=${encodeURIComponent(title)}`);
	await expect(page.getByRole('cell', { name: title })).toBeVisible();
});

test('management campaigns: hides campaigns the organization only owns', async ({ page }) => {
	const title = await titleOf('campaign-si-health-lr-default');

	await page.goto(`/portal/management/campaigns?page=1&pageSize=10&search=${encodeURIComponent(title)}`);
	await expect(page.getByText(title, { exact: true })).toBeHidden();
});
