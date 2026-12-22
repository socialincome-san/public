import { homePathOf, storageStateOf, type Actor } from '../../setup/utils';
import { expect, test } from '../../test';

type Visitor = Actor | 'anonymous';
// A signed-in actor turned away from an area is sent to the login, which sends them on to their own area ('home')
type Outcome = 'page' | 'login' | 'home' | 'not found';

const VISITORS: Visitor[] = ['anonymous', 'contributor', 'partner', 'member', 'user'];

// Which signed-in actor reaches which area. A new area or role gets a row here, so a missing guard fails a test.
const AREAS: { path: string; outcomes: Record<Visitor, Outcome> }[] = [
	{
		path: '/portal',
		outcomes: { anonymous: 'login', contributor: 'home', partner: 'home', member: 'page', user: 'page' },
	},
	{
		path: '/portal/admin/users',
		outcomes: { anonymous: 'login', contributor: 'home', partner: 'home', member: 'not found', user: 'page' },
	},
	{
		path: '/portal/admin/campaigns',
		outcomes: { anonymous: 'login', contributor: 'home', partner: 'home', member: 'not found', user: 'page' },
	},
	{
		path: '/portal/admin/audit-log',
		outcomes: { anonymous: 'login', contributor: 'home', partner: 'home', member: 'not found', user: 'page' },
	},
	{
		path: '/portal/messaging/delivery-log',
		outcomes: { anonymous: 'login', contributor: 'home', partner: 'home', member: 'not found', user: 'page' },
	},
	{
		path: '/portal/management/recipients',
		outcomes: { anonymous: 'login', contributor: 'home', partner: 'home', member: 'page', user: 'page' },
	},
	{
		path: '/portal/delivery/payouts',
		outcomes: { anonymous: 'login', contributor: 'home', partner: 'home', member: 'page', user: 'page' },
	},
	{
		path: '/partner-space/recipients',
		outcomes: { anonymous: 'login', contributor: 'home', partner: 'page', member: 'home', user: 'home' },
	},
	{
		path: '/en/usd/dashboard/campaigns',
		outcomes: { anonymous: 'login', contributor: 'page', partner: 'home', member: 'home', user: 'home' },
	},
	{
		path: '/en/usd/dashboard/contributions',
		outcomes: { anonymous: 'login', contributor: 'page', partner: 'home', member: 'home', user: 'home' },
	},
];

for (const { path, outcomes } of AREAS) {
	for (const visitor of VISITORS) {
		const outcome = outcomes[visitor];
		test(`access areas: ${visitor} on ${path} gets ${outcome}`, async ({ browser }) => {
			const context = await browser.newContext(visitor === 'anonymous' ? {} : { storageState: storageStateOf(visitor) });
			const page = await context.newPage();
			const response = await page.goto(path);

			if (outcome === 'login') {
				await expect(page).toHaveURL(/\/login(\?|$)/);
			} else if (outcome === 'home') {
				if (visitor === 'anonymous') {
					throw new Error('An anonymous visitor has no area of their own');
				}
				await expect(page).toHaveURL((url) => url.pathname.includes(homePathOf(visitor)));
			} else if (outcome === 'not found') {
				await expect(page.getByText('Page not found')).toBeVisible();
			} else {
				expect(response?.status()).toBeLessThan(400);
				// The pages are prerendered shells: a redirect of the session check arrives later in the stream
				await page.waitForLoadState('networkidle');
				expect(new URL(page.url()).pathname).toBe(path);
				await expect(page.getByText('Page not found')).toBeHidden();
			}

			await context.close();
		});
	}
}
