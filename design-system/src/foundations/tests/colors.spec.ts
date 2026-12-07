import { test } from '@playwright/test';
import { storyTestsFor } from '../../../test/helpers/playwright';

test.describe('Foundations/Colors', () => {
	storyTestsFor('/colors.stories.tsx');
});
