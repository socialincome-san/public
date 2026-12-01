import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/LeadSection', () => {
	storyTestsFor('/lead-section.stories.tsx');
});
