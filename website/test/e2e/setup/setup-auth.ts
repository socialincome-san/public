import { test } from '../test';
import { assertContactExistsByEmail } from '../utils';
import { loginAs } from './utils';

test('setup auth: logs in the default actors', async ({ browser }) => {
	// Four email-link logins, each polling the emulator for its link
	test.slow();

	await assertContactExistsByEmail('power@portal.test');
	await loginAs(browser, 'user');

	await assertContactExistsByEmail('smh2@portal.test');
	await loginAs(browser, 'member');

	await assertContactExistsByEmail('coreh@dashboard.test');
	await loginAs(browser, 'contributor');

	await assertContactExistsByEmail('sl@partner.test');
	await loginAs(browser, 'partner');
});
