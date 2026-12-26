import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Certification Badge', () => {
	storyTestsFor('/certification-badge.stories.tsx');
});
