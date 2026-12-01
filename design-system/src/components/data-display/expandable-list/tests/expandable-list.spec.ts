import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Expandable List', () => {
	storyTestsFor('/expandable-list.stories.tsx');
});
