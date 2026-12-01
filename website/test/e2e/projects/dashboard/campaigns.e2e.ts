import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../test';
import { shownCampaignTitle } from '../../utils';

test('dashboard campaigns: a contributor without campaigns can start one', async ({ page }) => {
	await page.goto('/en/usd/dashboard/campaigns');
	const main = page.getByRole('main');
	await expect(main.getByText("You haven't created a campaign yet.")).toBeVisible();
	await expect(main.getByRole('button', { name: 'Create campaign' })).toBeVisible();
});

test('dashboard campaigns: lists the campaigns the contributor owns', async ({ page }) => {
	const campaign = await prisma.campaign.update({
		where: { id: 'campaign-si-core-sl-active-operations' },
		data: { contributorId: 'contributor-core-high', endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
		select: { slug: true },
	});
	const slug = shownCampaignTitle(campaign.slug);

	await page.goto('/en/usd/dashboard/campaigns');
	const main = page.getByRole('main');
	// Without a Storyblok story (the fixtures have none), the campaign shows its slug and counts as private
	await expect(main.getByText(slug, { exact: true })).toBeVisible();
	await expect(main.getByText('Private', { exact: true })).toBeVisible();
	await expect(main.getByRole('link', { name: 'View' })).toHaveAttribute('href', `/en/usd/campaigns/${slug}`);
});
