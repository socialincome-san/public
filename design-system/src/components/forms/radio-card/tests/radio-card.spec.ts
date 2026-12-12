import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/RadioCard', () => {
	storyTestsFor('/radio-card.stories.tsx');
});
