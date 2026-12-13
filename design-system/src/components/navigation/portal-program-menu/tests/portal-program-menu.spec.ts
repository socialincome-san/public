import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/PortalProgramMenu', () => {
	storyTestsFor('/portal-program-menu.stories.tsx');
});
