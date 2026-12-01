import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../../test';

// Without a Storyblok story (the fixtures have none), a campaign is shown by its slug
const slugOf = async (id: string) => {
	const { slug } = await prisma.campaign.findUniqueOrThrow({ where: { id }, select: { slug: true } });
	if (!slug) {
		throw new Error(`Seeded campaign ${id} without slug`);
	}

	return slug;
};

test('management campaigns: lists campaigns of the active organization', async ({ page }) => {
	const title = await slugOf('campaign-si-core-sl-default');

	await page.goto(`/portal/management/campaigns?page=1&pageSize=10&search=${encodeURIComponent(title)}`);
	await expect(page.getByRole('cell', { name: title })).toBeVisible();
});

test('management campaigns: hides campaigns the organization only owns', async ({ page }) => {
	const title = await slugOf('campaign-si-health-lr-default');

	await page.goto(`/portal/management/campaigns?page=1&pageSize=10&search=${encodeURIComponent(title)}`);
	await expect(page.getByText(title, { exact: true })).toBeHidden();
});
