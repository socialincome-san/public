import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Accordion', () => {
	storyTestsFor('/accordion.stories.tsx');
});
