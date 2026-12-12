import { test } from '@playwright/test';
import { storyTestsFor } from '../../../test/helpers/playwright';

test.describe('Foundations/Spacing & Layout', () => {
	storyTestsFor('/spacing-and-layout.stories.tsx');
});
