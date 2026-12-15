import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Note Composer', () => {
	storyTestsFor('/note-composer.stories.tsx');
});
