import { prisma } from '@/lib/database/prisma';
import { type Page } from '@playwright/test';
import { expect, test } from '../../../test';

const getEditableSurveys = async () => {
	const surveys = await prisma.survey.findMany({
		where: { recipient: { programId: { not: null } } },
		select: {
			id: true,
			name: true,
			accessEmail: true,
			recipient: { select: { contact: { select: { firstName: true, lastName: true } } } },
		},
		orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
		take: 2,
	});
	if (surveys.length < 2) {
		throw new Error('Expected at least two surveys in seed data.');
	}

	return surveys;
};

const openSurvey = async (page: Page, surveyId: string) => {
	await page.goto(`/portal/management/surveys?page=1&pageSize=10&search=${encodeURIComponent(surveyId)}`);
	await page.locator('tbody tr').first().locator('td').first().click();
	await page.getByTestId('dynamic-form').waitFor({ state: 'visible' });
};

test('management surveys: editing the access password saves it', async ({ page, form }) => {
	const [survey] = await getEditableSurveys();
	const accessPw = `pw-${Date.now()}-updated`;

	await openSurvey(page, survey.id);
	await form.fill({ accessPw });
	await form.save();

	expect(await prisma.survey.findUniqueOrThrow({ where: { id: survey.id }, select: { accessPw: true } })).toEqual({
		accessPw,
	});
});

test('management surveys: an access email in use is rejected', async ({ page, form }) => {
	const [firstSurvey, secondSurvey] = await getEditableSurveys();

	await openSurvey(page, firstSurvey.id);
	await form.fill({ accessEmail: secondSurvey.accessEmail });

	await form.saveExpectingError('Error saving survey: A survey with this access email already exists.');
});

test('management surveys: a name in use for the recipient is rejected', async ({ page, form }) => {
	const [firstSurvey, secondSurvey] = await getEditableSurveys();
	const { firstName, lastName } = secondSurvey.recipient.contact;

	await openSurvey(page, firstSurvey.id);
	await form.fill({ name: secondSurvey.name });
	await form.select('recipientId', `${firstName} ${lastName}`);

	await form.saveExpectingError('Error saving survey: A survey with this name already exists for the selected recipient.');
});
