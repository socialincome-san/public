import { test } from '@playwright/test';
import { storyTestsFor } from '../../../test/helpers/playwright';

test.describe('Foundations/Motion', () => {
	storyTestsFor('/motion.stories.tsx');
});
