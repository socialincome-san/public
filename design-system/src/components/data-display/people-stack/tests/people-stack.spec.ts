import { test } from '@playwright/test';
import { storyTestsFor } from '../../../../../test/helpers/playwright';

test.describe('Data Display/PeopleStack', () => {
	storyTestsFor('/people-stack.stories.tsx');
});
