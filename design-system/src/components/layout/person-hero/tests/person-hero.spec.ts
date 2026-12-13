import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Layout/PersonHero', () => {
	storyTestsFor('/person-hero.stories.tsx');
});
