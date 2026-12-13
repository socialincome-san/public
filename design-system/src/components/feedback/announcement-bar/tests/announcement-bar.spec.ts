import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/AnnouncementBar', () => {
	storyTestsFor('/announcement-bar.stories.tsx');
});
