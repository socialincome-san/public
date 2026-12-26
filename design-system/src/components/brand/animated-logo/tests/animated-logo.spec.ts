import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Brand/Animated Logo', () => {
	storyTestsFor('/animated-logo.stories.tsx');
});
