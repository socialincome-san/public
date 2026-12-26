import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Circle Card List', () => {
	storyTestsFor('/circle-card-list.stories.tsx');
});
