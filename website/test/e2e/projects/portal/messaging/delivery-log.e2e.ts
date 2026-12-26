import { prisma } from '@/lib/database/prisma';
import { expect, test } from '../../../test';

// `updatedAt` is when the job last reported progress
const createJob = (templateFriendlyName: string, status: 'running' | 'completed', startedAt: Date) =>
	prisma.messagingJob.create({
		data: {
			templateSid: 'HX00000000000000000000000000000000',
			templateFriendlyName,
			channelRequested: 'whatsapp',
			recipientType: 'recipients',
			assignments: {},
			totalSelected: 2,
			sentCount: 1,
			skippedCount: 1,
			status,
			createdById: 'user-si-power',
			startedAt,
			updatedAt: startedAt,
			messages: {
				create: [
					{
						contactId: 'ct-contributor-core-high',
						phoneNumber: '+23270000001',
						channelRequested: 'whatsapp',
						channelUsed: 'sms',
						fellBack: true,
						renderedBody: 'Hello',
						twilioStatus: 'delivered',
					},
				],
			},
		},
		select: { id: true },
	});

test('messaging delivery log: shows that no job ran yet', async ({ page }) => {
	await page.goto('/portal/messaging/delivery-log');
	await expect(page.getByText('No messaging jobs yet.')).toBeVisible();
});

test('messaging delivery log: lists a job and opens its messages', async ({ page }) => {
	const { id } = await createJob('Survey reminder', 'completed', new Date());

	await page.goto('/portal/messaging/delivery-log');
	const cells = page.getByRole('row').filter({ hasText: 'Survey reminder' }).getByRole('cell');
	await expect(cells).toHaveText([
		'Survey reminder',
		'whatsapp',
		'1 / 2',
		'completed',
		/\d{4}/,
		'si_power_user global_owner',
	]);
	await cells.getByRole('link', { name: 'Survey reminder' }).click();

	await expect(page).toHaveURL(`/portal/messaging/delivery-log/${id}`);
	await expect(page.getByRole('row').filter({ hasText: 'contributor_core_high recurring' })).toContainText('delivered');
});

test('messaging delivery log: marks a job that stopped reporting as interrupted', async ({ page }) => {
	const { id } = await createJob('Onboarding', 'running', new Date(Date.now() - 60 * 60 * 1000));

	await page.goto('/portal/messaging/delivery-log');
	await expect(page.getByRole('row').filter({ hasText: 'Onboarding' }).getByRole('cell').nth(3)).toHaveText('interrupted');
	expect(await prisma.messagingJob.findUniqueOrThrow({ where: { id }, select: { status: true } })).toEqual({
		status: 'interrupted',
	});
});

test('messaging delivery log: page links show the same rows with another preference', async ({ page }) => {
	const { id } = await createJob('Paged job', 'completed', new Date());
	await prisma.messagingJob.createMany({
		data: Array.from({ length: 11 }, (_, index) => ({
			templateSid: 'HX00000000000000000000000000000000',
			templateFriendlyName: `Older job ${index}`,
			channelRequested: 'whatsapp' as const,
			recipientType: 'recipients',
			assignments: {},
			totalSelected: 0,
			status: 'completed' as const,
			createdById: 'user-si-power',
			startedAt: new Date(Date.now() - (index + 1) * 60_000),
		})),
	});
	await prisma.messageLog.createMany({
		data: Array.from({ length: 29 }, () => ({
			jobId: id,
			contactId: 'ct-contributor-core-high',
			channelRequested: 'whatsapp' as const,
			renderedBody: 'Hello',
		})),
	});

	await page.goto('/portal/messaging/delivery-log');
	await page.getByRole('link', { name: 'Next' }).click();
	await expect(page.getByText('Page 2 of 2 (12 jobs)')).toBeVisible();
	const jobsUrl = page.url();

	await page.goto(`/portal/messaging/delivery-log/${id}`);
	await page.getByRole('link', { name: 'Next' }).click();
	await expect(page.getByText('Page 2 of 2 (30 messages)')).toBeVisible();
	const messagesUrl = page.url();

	await prisma.user.update({ where: { id: 'user-si-power' }, data: { tablePageSize: 50 } });

	await page.goto(jobsUrl);
	await expect(page.getByText('Page 2 of 2 (12 jobs)')).toBeVisible();
	await page.goto(messagesUrl);
	await expect(page.getByText('Page 2 of 2 (30 messages)')).toBeVisible();
});
