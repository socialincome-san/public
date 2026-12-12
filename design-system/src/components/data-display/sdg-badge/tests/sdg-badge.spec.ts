import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/SdgBadge', () => {
	storyTestsFor('/sdg-badge.stories.tsx');
});
