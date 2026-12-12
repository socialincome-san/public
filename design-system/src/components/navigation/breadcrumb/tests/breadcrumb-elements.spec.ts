import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/BreadcrumbElements', () => {
	storyTestsFor('/breadcrumb-elements.stories.tsx');
});
