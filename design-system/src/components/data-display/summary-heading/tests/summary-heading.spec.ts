import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/SummaryHeading', () => {
	storyTestsFor('/summary-heading.stories.tsx');
});
