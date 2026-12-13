import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/LocaleCurrencySwitcher', () => {
	storyTestsFor('/locale-currency-switcher.stories.tsx');
});
