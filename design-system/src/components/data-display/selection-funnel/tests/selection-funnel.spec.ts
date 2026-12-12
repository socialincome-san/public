import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/SelectionFunnel', () => {
	storyTestsFor('/selection-funnel.stories.tsx');
});
