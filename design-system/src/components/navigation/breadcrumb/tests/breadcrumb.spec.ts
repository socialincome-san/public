import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/Breadcrumb', () => {
	storyTestsFor('/breadcrumb.stories.tsx');
});
