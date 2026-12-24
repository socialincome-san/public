import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/RankedList', () => {
	storyTestsFor('/ranked-list.stories.tsx');
});
