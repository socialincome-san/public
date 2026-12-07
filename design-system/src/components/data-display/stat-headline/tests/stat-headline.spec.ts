import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/StatHeadline', () => {
	storyTestsFor('/stat-headline.stories.tsx');
});
