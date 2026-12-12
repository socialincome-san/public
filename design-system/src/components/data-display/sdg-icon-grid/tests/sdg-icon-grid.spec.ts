import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/SdgIconGrid', () => {
	storyTestsFor('/sdg-icon-grid.stories.tsx');
});
