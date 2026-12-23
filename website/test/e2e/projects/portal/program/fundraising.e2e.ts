import { prisma } from '@/lib/database/prisma';
import { expectNoA11yViolations } from '../../../a11y';
import { expect, test } from '../../../test';
import { shownCampaignTitle } from '../../../utils';

const titleOf = async (id: string) =>
	shownCampaignTitle((await prisma.campaign.findUniqueOrThrow({ where: { id }, select: { slug: true } })).slug);

test('program fundraising: operators see the campaigns of the program', async ({ page }) => {
	const title = await titleOf('campaign-si-core-sl-default');

	await page.goto(`/portal/programs/program-si-core-sl/fundraising?search=${encodeURIComponent(title)}`);
	await expect(page.getByRole('cell', { name: title })).toBeVisible();
	await expectNoA11yViolations(page);
});

test('program fundraising: owners are told that only operators see campaigns', async ({ page }) => {
	await page.goto('/portal/programs/program-si-health-lr/fundraising');
	await expect(page.getByText('Only program operators can see the fundraising campaigns of this program.')).toBeVisible();
	await expect(page.getByTestId('data-table')).toBeHidden();
	await expectNoA11yViolations(page);
});
