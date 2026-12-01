import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/PortalUserMenu', () => {
	storyTestsFor('/portal-user-menu.stories.tsx');
});
