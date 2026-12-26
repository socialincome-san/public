import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Aspect Ratio Select', () => {
	storyTestsFor('/aspect-ratio-select.stories.tsx');
});
