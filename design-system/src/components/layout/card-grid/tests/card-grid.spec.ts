import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/CardGrid', () => {
	storyTestsFor('/card-grid.stories.tsx');
});
