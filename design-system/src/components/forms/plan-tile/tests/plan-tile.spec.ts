import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/PlanTile', () => {
	storyTestsFor('/plan-tile.stories.tsx');
});
