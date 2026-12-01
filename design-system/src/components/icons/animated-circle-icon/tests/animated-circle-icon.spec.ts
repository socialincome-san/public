import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Icons/Animated Circle Icon', () => {
	storyTestsFor('/animated-circle-icon.stories.tsx');
});
