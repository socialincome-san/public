import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Image Comment Editor', () => {
	storyTestsFor('/image-comment-editor.stories.tsx');
});
