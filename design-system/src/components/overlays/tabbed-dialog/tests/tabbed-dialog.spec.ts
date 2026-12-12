import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/Tabbed Dialog', () => {
	storyTestsFor('/tabbed-dialog.stories.tsx');
});
