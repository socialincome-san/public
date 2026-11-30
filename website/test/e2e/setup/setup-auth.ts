import { test } from '../test';
import { assertContactExistsByEmail } from '../utils';
import { loginAs } from './utils';

// The worker's database is a fresh copy of the seeded template
test.use({ seed: false });

test('login default auth actors', async ({ browser }) => {
	await assertContactExistsByEmail('power@portal.test');
	await loginAs(browser, 'user');

	await assertContactExistsByEmail('smh2@portal.test');
	await loginAs(browser, 'member');

	await assertContactExistsByEmail('coreh@dashboard.test');
	await loginAs(browser, 'contributor');

	await assertContactExistsByEmail('sl@partner.test');
	await loginAs(browser, 'partner');
});
