import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/TickerPill', () => {
	storyTestsFor('/ticker-pill.stories.tsx');
});
