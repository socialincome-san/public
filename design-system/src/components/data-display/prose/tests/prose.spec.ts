import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Prose', () => {
	storyTestsFor('/prose.stories.tsx');
});
