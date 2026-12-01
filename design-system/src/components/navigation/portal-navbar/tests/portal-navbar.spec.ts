import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/PortalNavbar', () => {
	storyTestsFor('/portal-navbar.stories.tsx', { knownA11yIssues: ['link-name'] });
});
