import { prisma } from '@/lib/database/prisma';
import { type Page } from '@playwright/test';
import type { Form } from '../../../form';
import { getCampaignTitleForSlug } from '../../../get-campaign-title';
import { expect, test } from '../../../test';
import { clickDataTableActionItem } from '../../../utils';

type Amounts = { amount: string; amountChf: string; feesChf: string };

const campaignTitleOf = async (slug: string | null) => {
	if (!slug) {
		throw new Error('Seeded campaign without slug');
	}

	return getCampaignTitleForSlug(slug);
};

const anyContribution = async () => {
	const { contributorId, campaignId, contributor, campaign } = await prisma.contribution.findFirstOrThrow({
		select: {
			contributorId: true,
			campaignId: true,
			contributor: { select: { contact: { select: { firstName: true, lastName: true } } } },
			campaign: { select: { slug: true } },
		},
	});

	return {
		contributorId,
		campaignId,
		contributorName: `${contributor.contact.firstName} ${contributor.contact.lastName}`,
		campaignTitle: await campaignTitleOf(campaign.slug),
	};
};

const searchContributionsOf = async (page: Page, contributionId: string) => {
	const { contributor, campaign } = await prisma.contribution.findUniqueOrThrow({
		where: { id: contributionId },
		select: { contributor: { select: { contact: { select: { email: true } } } }, campaign: { select: { slug: true } } },
	});
	const { email } = contributor.contact;
	if (!email) {
		throw new Error('Seeded contributor without email');
	}
	await page.goto(`/portal/management/contributions?page=1&pageSize=10&search=${encodeURIComponent(email)}`);

	return { email, campaignTitle: await campaignTitleOf(campaign.slug) };
};

const addContribution = async (page: Page, form: Form, amounts: Amounts) => {
	const { contributorName, campaignTitle, ...ids } = await anyContribution();

	await page.goto('/portal/management/contributions');
	await clickDataTableActionItem(page, 'data-table-action-item-add-contribution');
	await form.select('contributor', contributorName);
	await form.select('campaign', campaignTitle);
	await form.fill({ amount: amounts.amount });
	await form.select('currency', 'USD');
	await form.fill({ amountChf: amounts.amountChf, feesChf: amounts.feesChf });
	await form.select('status', 'succeeded');

	return ids;
};

test('management contributions: adding a contribution saves it', async ({ page, form }) => {
	const { contributorId, campaignId } = await addContribution(page, form, {
		amount: '99.5',
		amountChf: '88.2',
		feesChf: '1.3',
	});
	await form.select('sourceType', 'Foundation / Grant');
	await form.save();

	const created = await prisma.contribution.findFirstOrThrow({
		where: {
			contributorId,
			campaignId,
			amount: 99.5,
			amountChf: 88.2,
			feesChf: 1.3,
			currency: 'USD',
			status: 'succeeded',
		},
		select: { sourceType: true },
	});
	expect(created.sourceType).toBe('foundation_grant');
});

test('management contributions: editing a contribution saves it', async ({ page, form }) => {
	const id = 'contribution-mixed-owner-2';

	const { email, campaignTitle } = await searchContributionsOf(page, id);
	const editableRow = page.getByRole('row').filter({ hasText: email }).filter({ hasText: campaignTitle }).first();
	await expect(editableRow.getByTestId('action-cell-icon')).toBeVisible();
	await editableRow.click();
	await expect(page.getByRole('heading', { name: 'Edit Contribution' })).toBeVisible();
	await form.fill({ amount: '123.45', amountChf: '111.11', feesChf: '2.22' });
	await form.select('status', 'pending');
	await form.save();

	const updated = await prisma.contribution.findUniqueOrThrow({
		where: { id },
		select: { amount: true, amountChf: true, feesChf: true, status: true },
	});
	expect({
		amount: Number(updated.amount),
		amountChf: Number(updated.amountChf),
		feesChf: Number(updated.feesChf),
		status: updated.status,
	}).toEqual({ amount: 123.45, amountChf: 111.11, feesChf: 2.22, status: 'pending' });
});

test('management contributions: owner-only contributions are hidden', async ({ page }) => {
	const { campaignTitle } = await searchContributionsOf(page, 'contribution-lr-high-1');

	await expect(page.getByText(campaignTitle, { exact: true })).toBeHidden();
});

test('management contributions: a negative amount is rejected', async ({ page, form }) => {
	await addContribution(page, form, { amount: '-1', amountChf: '1', feesChf: '1' });

	await form.saveExpectingError('Amount must be positive');
});
