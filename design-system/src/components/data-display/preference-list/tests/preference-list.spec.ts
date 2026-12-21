import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Preference List', () => {
	storyTestsFor('/preference-list.stories.tsx');
});
