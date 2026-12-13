import { test } from '@playwright/test';
import { storyTestsFor } from '../../../test/helpers/playwright';

test.describe('Foundations/Typography', () => {
	storyTestsFor('/typography.stories.tsx');
});
