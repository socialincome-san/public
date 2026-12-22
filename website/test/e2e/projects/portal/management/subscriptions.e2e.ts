import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../../test';

const loadSubscriptionContact = async (id: string) => {
	const subscription = await prisma.subscription.findUnique({
		where: { id },
		select: {
			stripeSubscriptionId: true,
			contributor: {
				select: {
					contact: {
						select: { email: true },
					},
				},
			},
		},
	});
	const email = subscription?.contributor.contact?.email;
	if (!subscription || !email) {
		throw new Error(`Missing email for subscription ${id}`);
	}

	return { email, stripeSubscriptionId: subscription.stripeSubscriptionId };
};

test('management subscriptions: shows subscriptions the organization operates', async ({ page }) => {
	const { email, stripeSubscriptionId } = await loadSubscriptionContact('subscription-core-high-stripe');
	if (!stripeSubscriptionId) {
		throw new Error('Expected operator subscription to have a Stripe ID');
	}

	await page.goto(`/portal/management/subscriptions?page=1&pageSize=10&search=${encodeURIComponent(email)}`);
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expect(page.getByRole('row').filter({ hasText: email })).toHaveCount(2);
	await expect(page.getByText(stripeSubscriptionId, { exact: true })).toBeVisible();
});

test('management subscriptions: hides subscriptions the organization only owns', async ({ page }) => {
	const { email, stripeSubscriptionId } = await loadSubscriptionContact('subscription-lr-high-stripe');
	if (!stripeSubscriptionId) {
		throw new Error('Expected owner-only subscription to have a Stripe ID');
	}

	await page.goto(`/portal/management/subscriptions?page=1&pageSize=10&search=${encodeURIComponent(email)}`);
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expect(page.getByText(stripeSubscriptionId, { exact: true })).toBeHidden();
});

test('management subscriptions: search sets the URL and filters the rows', async ({ page }) => {
	const { email } = await loadSubscriptionContact('subscription-core-high-stripe');

	await page.goto('/portal/management/subscriptions');
	await expect(page.getByTestId('data-table')).toBeVisible();

	await page.getByTestId('data-table-search-input').fill(email);
	await expect(page).toHaveURL((url) => url.searchParams.get('search') === email);
	await expect(page.getByRole('row').filter({ hasText: email })).toHaveCount(2);
});

test('management subscriptions: the table is read-only', async ({ page }) => {
	const { email } = await loadSubscriptionContact('subscription-core-high-stripe');

	await page.goto(`/portal/management/subscriptions?page=1&pageSize=10&search=${encodeURIComponent(email)}`);
	await expect(page.getByTestId('data-table')).toBeVisible();

	await expect(page.getByTestId('data-table-actions-button')).toHaveCount(0);
	await expect(page.getByTestId('action-cell-icon')).toHaveCount(0);

	await page.getByRole('row').filter({ hasText: email }).first().click();
	await expect(page.getByRole('heading', { name: /edit/i })).toHaveCount(0);
	await expect(page.getByTestId('dynamic-form')).toHaveCount(0);
});

test('management subscriptions: a search without matches shows no rows', async ({ page }) => {
	await page.goto('/portal/management/subscriptions?page=1&pageSize=10&search=no-such-subscription');
	await expect(page.getByText('No subscriptions found')).toBeVisible();
});

test('management subscriptions: the filter of an unavailable campaign can be cleared', async ({ page }) => {
	await page.goto('/portal/management/subscriptions?page=1&pageSize=10&campaignId=no-such-campaign');
	await expect(page.getByText('No subscriptions found')).toBeVisible();

	await page.getByTestId('data-table-filters-button').click();
	await expect(page.getByTestId('data-table-filter-campaign-trigger')).toHaveText('Unavailable campaign');
	await page.getByRole('button', { name: 'Clear', exact: true }).click();

	await expect(page).toHaveURL((url) => !url.searchParams.has('campaignId'));
	await expect(page.getByText('No subscriptions found')).toBeHidden();
});
