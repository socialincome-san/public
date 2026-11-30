import type { Browser } from '@playwright/test';
import { storageStateOf, type Actor } from '../../setup/utils';
import { expect, test } from '../../test';

test.use({ seed: false });

type Visitor = Actor | 'anonymous';
type Outcome = 'page' | 'login' | 'not found';

const VISITORS: Visitor[] = ['anonymous', 'contributor', 'partner', 'member', 'user'];

// Which signed-in actor reaches which area. A new area or role gets a row here, so a missing guard fails a test.
const AREAS: { path: string; outcomes: Record<Visitor, Outcome> }[] = [
	{
		path: '/portal',
		outcomes: { anonymous: 'login', contributor: 'login', partner: 'login', member: 'page', user: 'page' },
	},
	{
		path: '/portal/admin/users',
		outcomes: { anonymous: 'login', contributor: 'login', partner: 'login', member: 'not found', user: 'page' },
	},
	{
		path: '/portal/admin/audit-log',
		outcomes: { anonymous: 'login', contributor: 'login', partner: 'login', member: 'not found', user: 'page' },
	},
	{
		path: '/portal/management/recipients',
		outcomes: { anonymous: 'login', contributor: 'login', partner: 'login', member: 'page', user: 'page' },
	},
	{
		path: '/portal/delivery/payouts',
		outcomes: { anonymous: 'login', contributor: 'login', partner: 'login', member: 'page', user: 'page' },
	},
	{
		path: '/partner-space/recipients',
		outcomes: { anonymous: 'login', contributor: 'login', partner: 'page', member: 'login', user: 'login' },
	},
	{
		path: '/en/usd/dashboard/contributions',
		outcomes: { anonymous: 'login', contributor: 'page', partner: 'login', member: 'login', user: 'login' },
	},
];

const openAs = async (browser: Browser, visitor: Visitor, path: string) => {
	const context = await browser.newContext(visitor === 'anonymous' ? {} : { storageState: storageStateOf(visitor) });
	const page = await context.newPage();
	const response = await page.goto(path);

	return { page, response, close: () => context.close() };
};

for (const { path, outcomes } of AREAS) {
	for (const visitor of VISITORS) {
		const outcome = outcomes[visitor];
		test(`access areas: ${visitor} on ${path} gets ${outcome}`, async ({ browser }) => {
			const { page, response, close } = await openAs(browser, visitor, path);

			if (outcome === 'login') {
				await expect(page).toHaveURL(/\/login(\?|$)/);
			} else if (outcome === 'not found') {
				await expect(page.getByText('Page not found')).toBeVisible();
			} else {
				expect(response?.status()).toBeLessThan(400);
				expect(new URL(page.url()).pathname).toBe(path);
				await expect(page.getByText('Page not found')).toBeHidden();
			}

			await close();
		});
	}
}
