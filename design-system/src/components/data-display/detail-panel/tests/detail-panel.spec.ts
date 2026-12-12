import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/DetailPanel', () => {
	storyTestsFor('/detail-panel.stories.tsx');
});
