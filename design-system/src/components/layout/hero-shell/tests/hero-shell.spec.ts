import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/HeroShell', () => {
	storyTestsFor('/hero-shell.stories.tsx');
});
