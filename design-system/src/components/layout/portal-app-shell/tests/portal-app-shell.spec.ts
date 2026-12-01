import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/PortalAppShell', () => {
	storyTestsFor('/portal-app-shell.stories.tsx', { knownA11yIssues: ['link-name'] });
});
