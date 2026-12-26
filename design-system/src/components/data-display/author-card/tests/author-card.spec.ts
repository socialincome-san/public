import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/AuthorCard', () => {
	storyTestsFor('/author-card.stories.tsx');
});
