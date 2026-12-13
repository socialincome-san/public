import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/PersonNav', () => {
	storyTestsFor('/person-nav.stories.tsx');
});
