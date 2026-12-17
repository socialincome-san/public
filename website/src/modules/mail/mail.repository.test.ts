const mockFindMany = jest.fn();
const mockCount = jest.fn();
const mockCreateMany = jest.fn();
const mockUpdateMany = jest.fn();
const mockUpdateManyAndReturn = jest.fn();
const mockContactFindFirst = jest.fn();

jest.mock('@/lib/database/prisma', () => ({
	prisma: {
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

	const unclaimed = (staleQueuedBefore: Date) => [
		{ status: 'scheduled' },
		{
			status: 'failed',
			OR: [
				{ errorMessage: null },
				{ errorMessage: { not: 'The attempt stopped before its outcome was logged. Delivery unknown.' } },
			],
		},
		{ status: 'queued', updatedAt: { lt: staleQueuedBefore } },
		{ status: 'queued', updatedAt: null, createdAt: { lt: staleQueuedBefore } },
	];

	test('claims a due, unclaimed row with the attempt count it read and counts the attempt', async () => {
		const staleQueuedBefore = new Date('2026-12-10T11:45:00.000Z');
		const content = {
			toEmail: 'lea@example.com',
			fromEmail: 'aurelie@socialincome.org',
			subject: 'Subject',
			body: 'Body',
			bodyHtml: null,
			language: 'en',
		};

		await updateSentEmailIfRetryable({ id: 'email-1', attempts: 2 }, { staleQueuedBefore, now }, content);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				id: 'email-1',
				attempts: 2,
				providerMessageId: null,
				OR: unclaimed(staleQueuedBefore),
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

	test('counts a failure before the claim, unless another run claimed the row since', async () => {
		const staleQueuedBefore = new Date('2026-12-10T11:45:00.000Z');
		const scheduledFor = new Date('2026-12-10T12:30:00.000Z');

		await updateSentEmailForRetry({ id: 'email-1', attempts: 2 }, staleQueuedBefore, {
			scheduledFor,
			errorMessage: 'Could not count contributions',
		});

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: { id: 'email-1', attempts: 2, providerMessageId: null, OR: unclaimed(staleQueuedBefore) },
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
		const staleQueuedBefore = new Date('2026-12-10T11:45:00.000Z');

		await updateSentEmailsToSkipped(
			{ id: 'email-1', toEmail: 'lea@example.com', contactId: null, attempts: 1 },
			['newsletter-welcome-1', 'newsletter-welcome-2'],
			'Has donated since the signup',
			staleQueuedBefore,
		);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				providerMessageId: null,
				OR: [
					{ id: 'email-1', attempts: 1, OR: unclaimed(staleQueuedBefore) },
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
		const staleQueuedBefore = new Date('2026-12-10T11:45:00.000Z');

		await updateSentEmailsToSkipped(
			{ id: 'email-1', toEmail: 'new@example.com', contactId: 'contact-1', attempts: 2 },
			['donor-welcome-1', 'donor-welcome-2'],
			'Unsubscribed from these emails',
			staleQueuedBefore,
		);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				providerMessageId: null,
				OR: [
					{ id: 'email-1', attempts: 2, OR: unclaimed(staleQueuedBefore) },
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

	test('applies pagination and the stable default sort', async () => {
		await findPaginatedSentEmails({
			page: 3,
			pageSize: 50,
			search: '',
		});

		expect(mockFindMany).toHaveBeenCalledWith({
			where: undefined,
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
		expect(mockCount).toHaveBeenCalledWith({ where: undefined });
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
