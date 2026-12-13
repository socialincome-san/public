import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/Markdown Editor', () => {
	storyTestsFor('/markdown-editor.stories.tsx');
});
