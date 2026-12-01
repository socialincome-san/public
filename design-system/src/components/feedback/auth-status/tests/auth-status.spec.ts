import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/AuthStatus', () => {
	storyTestsFor('/auth-status.stories.tsx');
});
