import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/TileNav', () => {
	storyTestsFor('/tile-nav.stories.tsx');
});
