import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Card', () => {
	storyTestsFor('/card.stories.tsx');
});
