import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Tag List', () => {
	storyTestsFor('/tag-list.stories.tsx');
});
