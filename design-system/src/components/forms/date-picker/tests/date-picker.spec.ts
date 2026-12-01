import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/DatePicker', () => {
	storyTestsFor('/date-picker.stories.tsx');
});
