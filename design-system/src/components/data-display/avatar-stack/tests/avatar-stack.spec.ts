import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/AvatarStack', () => {
	storyTestsFor('/avatar-stack.stories.tsx');
});
