import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Form', () => {
	storyTestsFor('/form.stories.tsx');
});
