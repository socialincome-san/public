import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/CountryFlag', () => {
	storyTestsFor('/country-flag.stories.tsx');
});
