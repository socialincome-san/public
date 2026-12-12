import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/LoginLink', () => {
	storyTestsFor('/login-link.stories.tsx');
});
