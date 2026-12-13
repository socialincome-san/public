import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Overlays/DropdownMenu', () => {
	storyTestsFor('/dropdown-menu.stories.tsx');
});
