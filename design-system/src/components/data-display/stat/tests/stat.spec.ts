import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Stat', () => {
	storyTestsFor('/stat.stories.tsx');
});
