import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Separator', () => {
	storyTestsFor('/separator.stories.tsx');
});
