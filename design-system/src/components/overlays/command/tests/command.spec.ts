import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/Command', () => {
	storyTestsFor('/command.stories.tsx');
});
