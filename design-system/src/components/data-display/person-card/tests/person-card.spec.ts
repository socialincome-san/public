import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/PersonCard', () => {
	storyTestsFor('/person-card.stories.tsx');
});
