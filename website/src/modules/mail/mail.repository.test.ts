const mockFindMany = jest.fn();
const mockCount = jest.fn();
const mockCreateMany = jest.fn();
const mockUpdateMany = jest.fn();
const mockUpdateManyAndReturn = jest.fn();
const mockContactFindFirst = jest.fn();

jest.mock('@/lib/database/prisma', () => ({
	prisma: {
		$transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
		contact: { findFirst: mockContactFindFirst },
		sentEmail: {
			findMany: mockFindMany,
			count: mockCount,
			createMany: mockCreateMany,
			updateMany: mockUpdateMany,
			updateManyAndReturn: mockUpdateManyAndReturn,
		},
	},
}));

import { subDays } from 'date-fns';
import {
	createScheduledSentEmails,
	findContactIdByEmail,
	findDueSentEmails,
	findGivenUpSentEmails,
	findPaginatedSentEmails,
	updateClaimedSentEmailToFailed,
	updateSentEmailForRetry,
	updateSentEmailIfRetryable,
	updateSentEmailsToSkipped,
	updateStaleClaimsToFailed,
	updateStaleClaimToFailed,
	updateUnsentEmailsToScheduled,
} from './mail.repository';

describe('mail repository', () => {
	const now = new Date('2026-12-10T12:00:00.000Z');

	beforeEach(() => {
		jest.clearAllMocks();
		jest.useFakeTimers().setSystemTime(now);
		mockFindMany.mockResolvedValue([]);
		mockCount.mockResolvedValue(0);
		mockCreateMany.mockResolvedValue({ count: 0 });
		mockUpdateMany.mockResolvedValue({ count: 0 });
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	test('plans emails as scheduled rows without content and ignores ones that exist', async () => {
		const scheduledFor = new Date('2026-12-14T09:00:00.000Z');
		const row = {
			toEmail: 'lea@example.com',
			fromEmail: 'aurelie@socialincome.org',
			language: 'fr',
			contactId: null,
			type: 'newsletter-welcome-2',
			scheduledFor,
			idempotencyKey: 'sequence:newsletter-welcome-2:lea@example.com',
			data: { firstName: 'Lea' },
		};

		await createScheduledSentEmails([row]);

		expect(mockCreateMany).toHaveBeenCalledWith({
			data: [{ ...row, subject: '', body: '', status: 'scheduled', sentAt: scheduledFor }],
			skipDuplicates: true,
		});
	});

	test('finds the contact of an address whatever its case', async () => {
		mockContactFindFirst.mockResolvedValue({ id: 'contact-1' });

		await expect(findContactIdByEmail('Lea@Example.com')).resolves.toEqual({ id: 'contact-1' });
		expect(mockContactFindFirst).toHaveBeenCalledWith({
			where: { email: { equals: 'Lea@Example.com', mode: 'insensitive' } },
			select: { id: true },
		});
	});

	test('ends expired scheduled claims as failed and takes them out of the outbox, whatever their attempt', async () => {
		const staleQueuedBefore = new Date('2026-12-10T11:45:00.000Z');
		mockUpdateManyAndReturn.mockResolvedValue([{ id: 'email-9' }]);

		await expect(updateStaleClaimsToFailed(staleQueuedBefore)).resolves.toEqual([{ id: 'email-9' }]);
		expect(mockUpdateManyAndReturn).toHaveBeenCalledWith({
			where: {
				scheduledFor: { not: null },
				providerMessageId: null,
				status: 'queued',
				updatedAt: { lt: staleQueuedBefore },
			},
			data: {
				status: 'failed',
				scheduledFor: null,
				errorMessage: 'The attempt stopped before its outcome was logged. Delivery unknown.',
				statusUpdatedAt: now,
			},
			select: { id: true },
		});
	});

	test('finds which of the given rows have failed for good', async () => {
		await findGivenUpSentEmails(['email-1', 'email-2'], 5);

		expect(mockFindMany).toHaveBeenCalledWith({
			where: { id: { in: ['email-1', 'email-2'] }, status: 'failed', attempts: { gte: 5 } },
			select: { id: true },
		});
	});

	test('finds due rows that are scheduled or failed, never queued ones, oldest first', async () => {
		await findDueSentEmails(now, 5, 50);

		expect(mockFindMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where: {
					scheduledFor: { lte: now },
					providerMessageId: null,
					attempts: { lt: 5 },
					status: { in: ['scheduled', 'failed'] },
				},
				orderBy: [{ scheduledFor: 'asc' }, { id: 'asc' }],
				take: 50,
			}),
		);
	});

	const unclaimed = [
		{ status: 'scheduled' },
		{
			status: 'failed',
			OR: [
				{ errorMessage: null },
				{ errorMessage: { not: 'The attempt stopped before its outcome was logged. Delivery unknown.' } },
			],
		},
	];

	test('claims a due, unclaimed row with the attempt count it read and counts the attempt, never a queued one', async () => {
		const content = {
			toEmail: 'lea@example.com',
			fromEmail: 'aurelie@socialincome.org',
			subject: 'Subject',
			body: 'Body',
			bodyHtml: null,
			language: 'en',
		};

		await updateSentEmailIfRetryable({ id: 'email-1', attempts: 2 }, now, content);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				id: 'email-1',
				attempts: 2,
				providerMessageId: null,
				OR: unclaimed,
				AND: [{ OR: [{ scheduledFor: null }, { scheduledFor: { lte: now } }] }],
			},
			data: { ...content, status: 'queued', attempts: 3, errorMessage: null, statusUpdatedAt: now },
		});
	});

	test('ends a stale claim of a reused row as failed with its delivery unknown, unless another run claimed it since', async () => {
		const staleQueuedBefore = new Date('2026-12-10T11:45:00.000Z');

		await updateStaleClaimToFailed({ id: 'email-1', attempts: 2 }, staleQueuedBefore);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				id: 'email-1',
				attempts: 2,
				providerMessageId: null,
				status: 'queued',
				OR: [{ updatedAt: { lt: staleQueuedBefore } }, { updatedAt: null, createdAt: { lt: staleQueuedBefore } }],
			},
			data: {
				status: 'failed',
				errorMessage: 'The attempt stopped before its outcome was logged. Delivery unknown.',
				statusUpdatedAt: now,
			},
		});
	});

	test('releases a claim only for the run that holds it', async () => {
		const scheduledFor = new Date('2026-12-10T12:30:00.000Z');

		await updateClaimedSentEmailToFailed(
			{ id: 'email-1', attempts: 3 },
			{ errorMessage: 'Could not send email', statusUpdatedAt: now, scheduledFor },
		);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: { id: 'email-1', attempts: 3, status: 'queued', providerMessageId: null },
			data: { errorMessage: 'Could not send email', statusUpdatedAt: now, scheduledFor, status: 'failed' },
		});
	});

	// The schedule of a series resumed after the check must stay.
	const checkedAt = new Date('2026-12-10T11:59:59.000Z');
	const unchangedSinceCheck = [{ OR: [{ statusUpdatedAt: null }, { statusUpdatedAt: { lt: checkedAt } }] }];

	test('counts a failure before the claim, unless another run claimed the row since', async () => {
		const scheduledFor = new Date('2026-12-10T12:30:00.000Z');

		await updateSentEmailForRetry(
			{ id: 'email-1', attempts: 2 },
			{
				scheduledFor,
				errorMessage: 'Could not count contributions',
			},
			checkedAt,
		);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: { id: 'email-1', attempts: 2, providerMessageId: null, AND: unchangedSinceCheck, OR: unclaimed },
			data: {
				scheduledFor,
				errorMessage: 'Could not count contributions',
				status: 'failed',
				attempts: 3,
				statusUpdatedAt: now,
			},
		});
	});

	test('skips the unclaimed row and the unsent rest of the series for an address without a contact', async () => {
		await updateSentEmailsToSkipped(
			{ id: 'email-1', toEmail: 'lea@example.com', contactId: null, attempts: 1 },
			['newsletter-welcome-1', 'newsletter-welcome-2'],
			'Has donated since the signup',
			checkedAt,
		);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				providerMessageId: null,
				AND: unchangedSinceCheck,
				OR: [
					{ id: 'email-1', attempts: 1, OR: unclaimed },
					{
						toEmail: 'lea@example.com',
						type: { in: ['newsletter-welcome-1', 'newsletter-welcome-2'] },
						status: { in: ['scheduled', 'failed'] },
						scheduledFor: { not: null },
					},
				],
			},
			data: { status: 'skipped', errorMessage: 'Has donated since the signup', statusUpdatedAt: now },
		});
	});

	test('skips the rest of the series by the linked contact, whatever address its rows still hold', async () => {
		await updateSentEmailsToSkipped(
			{ id: 'email-1', toEmail: 'new@example.com', contactId: 'contact-1', attempts: 2 },
			['donor-welcome-1', 'donor-welcome-2'],
			'Unsubscribed from these emails',
			checkedAt,
		);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				providerMessageId: null,
				AND: unchangedSinceCheck,
				OR: [
					{ id: 'email-1', attempts: 2, OR: unclaimed },
					{
						contactId: 'contact-1',
						type: { in: ['donor-welcome-1', 'donor-welcome-2'] },
						status: { in: ['scheduled', 'failed'] },
						scheduledFor: { not: null },
					},
				],
			},
			data: { status: 'skipped', errorMessage: 'Unsubscribed from these emails', statusUpdatedAt: now },
		});
	});

	test('reschedules unsent rows only, never one that was claimed or whose delivery is unknown', async () => {
		const scheduledFor = new Date('2026-12-12T12:00:00.000Z');

		await updateUnsentEmailsToScheduled([{ id: 'email-1', scheduledFor }]);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				id: 'email-1',
				status: { in: ['skipped', 'scheduled', 'failed'] },
				scheduledFor: { not: null },
				providerMessageId: null,
			},
			data: {
				status: 'scheduled',
				scheduledFor,
				sentAt: scheduledFor,
				attempts: 0,
				errorMessage: null,
				statusUpdatedAt: now,
			},
		});
	});

	test('applies pagination and the stable default sort', async () => {
		await findPaginatedSentEmails({
			page: 3,
			pageSize: 50,
			search: '',
		});

		expect(mockFindMany).toHaveBeenCalledWith({
			where: {},
			select: {
				id: true,
				sentAt: true,
				toEmail: true,
				fromEmail: true,
				subject: true,
				body: true,
				type: true,
				language: true,
				status: true,
				errorMessage: true,
				contact: {
					select: {
						firstName: true,
						lastName: true,
						email: true,
					},
				},
			},
			orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
			skip: 100,
			take: 50,
		});
		expect(mockCount).toHaveBeenCalledWith({ where: {} });
	});

	test('combines the filters and leaves emails that never went out out of the date range', async () => {
		await findPaginatedSentEmails({
			page: 1,
			pageSize: 10,
			search: '',
			sentEmailType: 'donor-welcome-1',
			sentEmailStatus: 'bounced',
			sentEmailLanguage: 'de',
			sentWithinDays: '7',
		});

		expect(mockCount).toHaveBeenCalledWith({
			where: {
				type: 'donor-welcome-1',
				status: 'bounced',
				language: 'de',
				sentAt: { gte: subDays(now, 7), lte: now },
				NOT: { status: { in: ['scheduled', 'skipped'] } },
			},
		});
	});

	test.each([
		['with', { errorMessage: { not: '' } }],
		['without', { OR: [{ errorMessage: null }, { errorMessage: '' }] }],
	])('filters emails %s an error', async (sentEmailError, errorFilter) => {
		await findPaginatedSentEmails({ page: 1, pageSize: 10, search: '', sentEmailError });

		expect(mockCount).toHaveBeenCalledWith({ where: { AND: errorFilter } });
	});

	test('ignores unknown filter values and keeps the type of the page', async () => {
		await findPaginatedSentEmails(
			{
				page: 1,
				pageSize: 10,
				search: '',
				sentEmailType: 'donor-welcome-1',
				sentEmailStatus: 'unknown',
				sentEmailError: 'unknown',
				sentWithinDays: 'abc',
			},
			'monthly-summary',
		);

		expect(mockCount).toHaveBeenCalledWith({ where: { type: 'monthly-summary' } });
	});

	test('searches all displayed content and applies the selected sort', async () => {
		await findPaginatedSentEmails({
			page: 1,
			pageSize: 10,
			search: '  Ada  ',
			sortBy: 'contact',
			sortDirection: 'asc',
		});

		const where = {
			OR: [
				{ id: { contains: 'Ada', mode: 'insensitive' } },
				{ toEmail: { contains: 'Ada', mode: 'insensitive' } },
				{ fromEmail: { contains: 'Ada', mode: 'insensitive' } },
				{ type: { contains: 'Ada', mode: 'insensitive' } },
				{ subject: { contains: 'Ada', mode: 'insensitive' } },
				{ body: { contains: 'Ada', mode: 'insensitive' } },
				{ errorMessage: { contains: 'Ada', mode: 'insensitive' } },
				{ contact: { firstName: { contains: 'Ada', mode: 'insensitive' } } },
				{ contact: { lastName: { contains: 'Ada', mode: 'insensitive' } } },
				{ contact: { email: { contains: 'Ada', mode: 'insensitive' } } },
			],
		};

		expect(mockFindMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where,
				orderBy: [{ contact: { firstName: 'asc' } }, { contact: { lastName: 'asc' } }, { id: 'asc' }],
			}),
		);
		expect(mockCount).toHaveBeenCalledWith({ where });
	});
});
