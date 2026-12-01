import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Actions/TextLink', () => {
	storyTestsFor('/text-link.stories.tsx');
});
