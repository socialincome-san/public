import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Feedback/CardAlertFooter', () => {
	storyTestsFor('/card-alert-footer.stories.tsx');
});
