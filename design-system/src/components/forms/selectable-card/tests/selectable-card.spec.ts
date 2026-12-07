import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Forms/SelectableCard', () => {
	storyTestsFor('/selectable-card.stories.tsx');
});
