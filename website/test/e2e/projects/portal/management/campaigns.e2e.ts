import { prisma } from '@/lib/database/prisma';
import { getCampaignTitleForSlug } from '../../../get-campaign-title';
import { expect, test } from '../../../test';

test('management campaigns: lists campaigns of the active organization', async ({ page }) => {
	const existing = await prisma.campaign.findUnique({
		where: { id: 'campaign-si-core-sl-default' },
		select: { slug: true },
	});
	expect(existing?.slug).toBeTruthy();
	const title = await getCampaignTitleForSlug(existing!.slug!);

	await page.goto(`/portal/management/campaigns?page=1&pageSize=10&search=${encodeURIComponent(title)}`);
	await expect(page.getByRole('cell', { name: title })).toBeVisible();
});

test('management campaigns: hides campaigns the organization only owns', async ({ page }) => {
	const ownerOnly = await prisma.campaign.findUnique({
		where: { id: 'campaign-si-health-lr-default' },
		select: { slug: true },
	});
	expect(ownerOnly?.slug).toBeTruthy();
	const title = await getCampaignTitleForSlug(ownerOnly!.slug!);

	await page.goto(`/portal/management/campaigns?page=1&pageSize=10&search=${encodeURIComponent(title)}`);
	await expect(page.getByText(title, { exact: true })).toBeHidden();
});
