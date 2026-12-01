import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/RecordSummary', () => {
	storyTestsFor('/record-summary.stories.tsx');
});
