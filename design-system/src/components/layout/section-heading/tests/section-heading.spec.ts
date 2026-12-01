import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/SectionHeading', () => {
	storyTestsFor('/section-heading.stories.tsx');
});
