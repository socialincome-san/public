import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/SdgCard', () => {
	storyTestsFor('/sdg-card.stories.tsx');
});
