const mockFindMany = jest.fn();
const mockCount = jest.fn();
const mockCreateMany = jest.fn();
const mockUpdateMany = jest.fn();

jest.mock('@/lib/database/prisma', () => ({
	prisma: {
		sentEmail: {
			findMany: mockFindMany,
			count: mockCount,
			createMany: mockCreateMany,
			updateMany: mockUpdateMany,
		},
	},
}));

import {
	createScheduledSentEmails,
	findDueSentEmails,
	findPaginatedSentEmails,
	updateSentEmailForRetry,
	updateSentEmailIfRetryable,
	updateSentEmailsToSkipped,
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

	test('finds due rows that are scheduled, failed or stuck in queued, oldest first', async () => {
		const staleQueuedBefore = new Date('2026-12-10T11:45:00.000Z');

		await findDueSentEmails(now, staleQueuedBefore, 5, 50);

		expect(mockFindMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where: {
					scheduledFor: { lte: now },
					providerMessageId: null,
					attempts: { lt: 5 },
					OR: [{ status: { in: ['scheduled', 'failed'] } }, { status: 'queued', updatedAt: { lt: staleQueuedBefore } }],
				},
				orderBy: [{ scheduledFor: 'asc' }, { id: 'asc' }],
				take: 50,
			}),
		);
	});

	test('claims a scheduled, failed or stuck row, but never one SendGrid accepted', async () => {
		const staleQueuedBefore = new Date('2026-12-10T11:45:00.000Z');
		const content = {
			fromEmail: 'aurelie@socialincome.org',
			subject: 'Subject',
			body: 'Body',
			bodyHtml: null,
			language: 'en',
		};

		await updateSentEmailIfRetryable('email-1', staleQueuedBefore, content);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				id: 'email-1',
				providerMessageId: null,
				OR: [
					{ status: 'scheduled' },
					{ status: 'failed' },
					{ status: 'queued', updatedAt: { lt: staleQueuedBefore } },
					{ status: 'queued', updatedAt: null, createdAt: { lt: staleQueuedBefore } },
				],
			},
			data: { ...content, status: 'queued', errorMessage: null, statusUpdatedAt: now },
		});
	});

	test('counts a failed attempt and moves the row to its next attempt', async () => {
		const scheduledFor = new Date('2026-12-10T12:30:00.000Z');

		await updateSentEmailForRetry('email-1', { scheduledFor, errorMessage: 'Could not send email' });

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: { id: 'email-1', providerMessageId: null },
			data: {
				scheduledFor,
				errorMessage: 'Could not send email',
				status: 'failed',
				attempts: { increment: 1 },
				statusUpdatedAt: now,
			},
		});
	});

	test('skips the row and the unsent rest of the series for that address', async () => {
		await updateSentEmailsToSkipped(
			{ id: 'email-1', toEmail: 'lea@example.com' },
			['newsletter-welcome-1', 'newsletter-welcome-2'],
			'Has donated since the signup',
		);

		expect(mockUpdateMany).toHaveBeenCalledWith({
			where: {
				providerMessageId: null,
				OR: [
					{ id: 'email-1' },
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
