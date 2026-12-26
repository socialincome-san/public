import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Navigation/WizardFooter', () => {
	storyTestsFor('/wizard-footer.stories.tsx');
});
