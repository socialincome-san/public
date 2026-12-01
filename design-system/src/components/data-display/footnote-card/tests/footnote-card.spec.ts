import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/FootnoteCard', () => {
	storyTestsFor('/footnote-card.stories.tsx');
});
