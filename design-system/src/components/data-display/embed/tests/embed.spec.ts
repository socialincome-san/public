import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Embed', () => {
	storyTestsFor('/embed.stories.tsx', { knownA11yIssues: ['aria-allowed-attr', 'aria-prohibited-attr'] });
});
