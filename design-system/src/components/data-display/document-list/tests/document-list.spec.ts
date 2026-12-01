import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/Document List', () => {
	storyTestsFor('/document-list.stories.tsx', { knownA11yIssues: ['list'] });
});
