import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/MediaHero', () => {
	storyTestsFor('/media-hero.stories.tsx');
});
