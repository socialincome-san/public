import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Circle Card', () => {
	storyTestsFor('/circle-card.stories.tsx');
});
