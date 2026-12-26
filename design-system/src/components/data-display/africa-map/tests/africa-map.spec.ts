import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/AfricaMap', () => {
	storyTestsFor('/africa-map.stories.tsx');
});
