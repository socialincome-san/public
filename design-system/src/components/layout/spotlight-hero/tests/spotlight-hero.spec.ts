import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/SpotlightHero', () => {
	storyTestsFor('/spotlight-hero.stories.tsx');
});
