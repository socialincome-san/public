import { test } from '@playwright/test';
import { storyTestsFor } from '../../../test/helpers/playwright';

test.describe('Foundations/Shadows', () => {
	storyTestsFor('/shadows.stories.tsx');
});
