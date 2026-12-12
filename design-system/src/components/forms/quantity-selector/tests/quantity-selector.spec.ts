import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Quantity Selector', () => {
	storyTestsFor('/quantity-selector.stories.tsx');
});
