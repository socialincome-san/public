import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/CheckoutFooter', () => {
	storyTestsFor('/checkout-footer.stories.tsx');
});
