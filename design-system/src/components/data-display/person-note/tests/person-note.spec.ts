import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Person Note', () => {
	storyTestsFor('/person-note.stories.tsx');
});
