import { test } from '@playwright/test';
import { storyTestsFor } from '../../../test/helpers/playwright';

test.describe('Foundations/Radius', () => {
	storyTestsFor('/radius.stories.tsx');
});
