import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/ContributionCard', () => {
	storyTestsFor('/contribution-card.stories.tsx');
});
