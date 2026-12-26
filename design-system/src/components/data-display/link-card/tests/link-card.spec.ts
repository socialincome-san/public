import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Link Card', () => {
	storyTestsFor('/link-card.stories.tsx');
});
