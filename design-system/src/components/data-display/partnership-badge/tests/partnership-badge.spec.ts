import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/PartnershipBadge', () => {
	storyTestsFor('/partnership-badge.stories.tsx');
});
