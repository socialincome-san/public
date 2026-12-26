import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/PersonPill', () => {
	storyTestsFor('/person-pill.stories.tsx');
});
