import type { Prisma } from '@/generated/prisma/client';
import { SentEmailStatus } from '@/generated/prisma/enums';
import { prisma } from '@/lib/database/prisma';
import { toSortKey } from '@/lib/utils/to-sort-key';
import { subDays } from 'date-fns';
import { DELIVERY_UNKNOWN_MESSAGE, sentWithinDaysOptions, type SentEmailTableQuery } from './mail.types';

// Contacts keep the case people typed, and a signup form may send another one.
export const findContactIdByEmail = async (email: string) =>
	prisma.contact.findFirst({
		where: { email: { equals: email, mode: 'insensitive' } },
		select: { id: true },
	});

export const findContactIdsByEmail = async (email: string, take: number) =>
	prisma.contact.findMany({
		where: { email: { equals: email, mode: 'insensitive' } },
		select: { id: true },
		take,
	});

export const findContactEmailAndLanguage = async (contactId: string) =>
	prisma.contact.findUnique({
		where: { id: contactId },
		select: { email: true, language: true },
	});

export const findPaginatedSentEmails = async (query: SentEmailTableQuery, type?: string) => {
	const search = query.search.trim();
	const searchWhere: Prisma.SentEmailWhereInput | undefined = search
		? {
				OR: [
					{ id: { contains: search, mode: 'insensitive' } },
					{ toEmail: { contains: search, mode: 'insensitive' } },
					{ fromEmail: { contains: search, mode: 'insensitive' } },
					{ type: { contains: search, mode: 'insensitive' } },
					{ subject: { contains: search, mode: 'insensitive' } },
					{ body: { contains: search, mode: 'insensitive' } },
					{ errorMessage: { contains: search, mode: 'insensitive' } },
					{ contact: { firstName: { contains: search, mode: 'insensitive' } } },
					{ contact: { lastName: { contains: search, mode: 'insensitive' } } },
					{ contact: { email: { contains: search, mode: 'insensitive' } } },
				],
			}
		: undefined;
	const where: Prisma.SentEmailWhereInput = {
		...searchWhere,
		type: type ?? query.sentEmailType,
		status: Object.values(SentEmailStatus).find((status) => status === query.sentEmailStatus),
		language: query.sentEmailLanguage,
		AND: buildErrorFilter(query.sentEmailError),
		...buildSentWithinFilter(query.sentWithinDays),
	};

	const [sentEmails, totalCount] = await Promise.all([
		prisma.sentEmail.findMany({
			where,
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
			orderBy: buildSentEmailOrderBy(query),
			skip: (query.page - 1) * query.pageSize,
			take: query.pageSize,
		}),
		prisma.sentEmail.count({ where }),
	]);

	return { sentEmails, totalCount };
};

export const groupSentEmailCountsByType = async (problemStatuses: SentEmailStatus[], problemsSince: Date) => {
	const [totals, problems] = await Promise.all([
		prisma.sentEmail.groupBy({
			by: ['type'],
			where: { type: { not: null }, status: { notIn: ['scheduled', 'skipped', 'queued', 'failed'] } },
			_count: { _all: true },
			_max: { sentAt: true },
		}),
		prisma.sentEmail.groupBy({
			by: ['type'],
			where: { type: { not: null }, status: { in: problemStatuses }, statusUpdatedAt: { gte: problemsSince } },
			_count: { _all: true },
		}),
	]);

	return { totals, problems };
};

export const groupSentEmailCountsByTypeAndStatus = async (types: string[]) =>
	prisma.sentEmail.groupBy({
		by: ['type', 'status'],
		where: { type: { in: types } },
		_count: { _all: true },
	});

export const findSentEmailByIdempotencyKey = async (idempotencyKey: string) =>
	prisma.sentEmail.findUnique({
		where: { idempotencyKey },
		select: { id: true, attempts: true },
	});

// A queued row is never claimed again: its run may still be sending, or died after SendGrid accepted the email.
const unclaimedStatuses: Prisma.SentEmailWhereInput[] = [
	{ status: 'scheduled' },
	// A plain `not` would also exclude rows without an error message.
	{ status: 'failed', OR: [{ errorMessage: null }, { errorMessage: { not: DELIVERY_UNKNOWN_MESSAGE } }] },
];

// Each claim counts one attempt, and only a run that read the current count can claim, so parallel runs
// never send the same row twice. The count then fences every later write of that run.
// A provider message ID means SendGrid accepted the email, so it is never sent again.
export const updateSentEmailIfRetryable = async (
	row: { id: string; attempts: number },
	now: Date,
	data: { toEmail: string; fromEmail: string; subject: string; body: string; bodyHtml: string | null; language: string },
) =>
	prisma.sentEmail.updateMany({
		where: {
			id: row.id,
			attempts: row.attempts,
			providerMessageId: null,
			OR: unclaimedStatuses,
			AND: [{ OR: [{ scheduledFor: null }, { scheduledFor: { lte: now } }] }],
		},
		data: {
			...data,
			status: 'queued',
			attempts: row.attempts + 1,
			errorMessage: null,
			statusUpdatedAt: now,
		},
	});

// For a send that reuses a row by idempotency key. The run that claimed it may have died after SendGrid
// accepted the email, so it ends as failed with its delivery unknown and is never sent again.
export const updateStaleClaimToFailed = async (row: { id: string; attempts: number }, staleQueuedBefore: Date) =>
	prisma.sentEmail.updateMany({
		where: {
			id: row.id,
			attempts: row.attempts,
			providerMessageId: null,
			status: 'queued',
			OR: [{ updatedAt: { lt: staleQueuedBefore } }, { updatedAt: null, createdAt: { lt: staleQueuedBefore } }],
		},
		data: { status: 'failed', errorMessage: DELIVERY_UNKNOWN_MESSAGE, statusUpdatedAt: new Date() },
	});

// Only the run that holds the claim may release it. A scheduled email gets its next try in the same write.
export const updateClaimedSentEmailToFailed = async (
	claim: { id: string; attempts: number },
	data: { errorMessage: string; statusUpdatedAt: Date; scheduledFor?: Date },
) =>
	prisma.sentEmail.updateMany({
		where: { id: claim.id, attempts: claim.attempts, status: 'queued', providerMessageId: null },
		data: { ...data, status: 'failed' },
	});

export const createSentEmail = async (data: {
	toEmail: string;
	fromEmail: string;
	subject: string;
	body: string;
	bodyHtml: string | null;
	language: string;
	contactId: string | null;
	type: string;
	status: SentEmailStatus;
	idempotencyKey: string | null;
	campaignId: string | null;
}): Promise<{ kind: 'created'; id: string } | { kind: 'duplicate' }> => {
	try {
		const sentEmail = await prisma.sentEmail.create({ data, select: { id: true } });

		return { kind: 'created', id: sentEmail.id };
	} catch (error) {
		if (isUniqueConstraintError(error)) {
			return { kind: 'duplicate' };
		}

		throw error;
	}
};

// Subject and body are rendered when the email is sent. Until then sentAt holds the planned time,
// so the log sorts scheduled emails by it.
export const createScheduledSentEmails = async (
	rows: {
		toEmail: string;
		fromEmail: string;
		language: string | null;
		contactId: string | null;
		type: string;
		scheduledFor: Date;
		idempotencyKey: string;
		data: { firstName: string | null };
	}[],
) =>
	prisma.sentEmail.createMany({
		data: rows.map((row) => ({
			...row,
			subject: '',
			body: '',
			status: 'scheduled' as const,
			sentAt: row.scheduledFor,
		})),
		skipDuplicates: true,
	});

// The run may have died before or after SendGrid accepted the email, so its delivery is unknown. Sending it
// again could deliver it twice: without scheduledFor the row leaves the outbox for good.
export const updateStaleClaimsToFailed = async (staleQueuedBefore: Date) =>
	prisma.sentEmail.updateManyAndReturn({
		where: {
			scheduledFor: { not: null },
			providerMessageId: null,
			status: 'queued',
			updatedAt: { lt: staleQueuedBefore },
		},
		data: {
			status: 'failed',
			scheduledFor: null,
			errorMessage: DELIVERY_UNKNOWN_MESSAGE,
			statusUpdatedAt: new Date(),
		},
		select: { id: true },
	});

export const findGivenUpSentEmails = async (ids: string[], maxAttempts: number) =>
	prisma.sentEmail.findMany({
		where: { id: { in: ids }, status: 'failed', attempts: { gte: maxAttempts } },
		select: { id: true },
	});

export const findDueSentEmails = async (now: Date, maxAttempts: number, take: number) =>
	prisma.sentEmail.findMany({
		where: {
			scheduledFor: { lte: now },
			providerMessageId: null,
			attempts: { lt: maxAttempts },
			status: { in: ['scheduled', 'failed'] },
		},
		select: {
			id: true,
			type: true,
			toEmail: true,
			contactId: true,
			language: true,
			data: true,
			attempts: true,
			contact: { select: { email: true, language: true, firstName: true } },
		},
		orderBy: [{ scheduledFor: 'asc' }, { id: 'asc' }],
		take,
	});

// A dispatch works on what it read at checkedAt. A row changed since then may belong to a resumed series, whose
// new schedule must stay.
const unchangedSince = (checkedAt: Date): Prisma.SentEmailWhereInput => ({
	OR: [{ statusUpdatedAt: null }, { statusUpdatedAt: { lt: checkedAt } }],
});

// For a failure before the claim. When another run has claimed the row since it was read, nothing changes.
export const updateSentEmailForRetry = async (
	row: { id: string; attempts: number },
	data: { scheduledFor: Date; errorMessage: string },
	checkedAt: Date,
) =>
	prisma.sentEmail.updateMany({
		where: {
			id: row.id,
			attempts: row.attempts,
			providerMessageId: null,
			AND: [unchangedSince(checkedAt)],
			OR: unclaimedStatuses,
		},
		data: { ...data, status: 'failed', attempts: row.attempts + 1, statusUpdatedAt: new Date() },
	});

// Skips the given row, unless another run has claimed it since it was read, and what is still planned
// of the same series for that person. A linked contact is matched by its ID: a send after an email change
// stores the new address on its own row only.
export const updateSentEmailsToSkipped = async (
	row: { id: string; toEmail: string; contactId: string | null; attempts: number },
	types: string[],
	reason: string,
	checkedAt: Date,
) =>
	prisma.sentEmail.updateMany({
		where: {
			providerMessageId: null,
			AND: [unchangedSince(checkedAt)],
			OR: [
				{ id: row.id, attempts: row.attempts, OR: unclaimedStatuses },
				{
					...(row.contactId ? { contactId: row.contactId } : { toEmail: row.toEmail }),
					type: { in: types },
					status: { in: ['scheduled', 'failed'] },
					scheduledFor: { not: null },
				},
			],
		},
		data: { status: 'skipped', errorMessage: reason, statusUpdatedAt: new Date() },
	});

export const findContactOfContributor = async (contributorId: string) =>
	prisma.contact.findFirst({
		where: { contributor: { id: contributorId } },
		select: { id: true, email: true },
	});

export const findSentEmailsOfContributor = async (contributorId: string, types: string[]) =>
	prisma.sentEmail.findMany({
		where: { contact: { contributor: { id: contributorId } }, type: { in: types } },
		select: {
			id: true,
			type: true,
			status: true,
			scheduledFor: true,
			sentAt: true,
			attempts: true,
			providerMessageId: true,
		},
	});

export const updateScheduledSentEmailsOfContributorToSkipped = async (
	contributorId: string,
	types: string[],
	reason: string,
) =>
	prisma.sentEmail.updateMany({
		where: {
			contact: { contributor: { id: contributorId } },
			type: { in: types },
			providerMessageId: null,
			status: { in: ['scheduled', 'failed'] },
			scheduledFor: { not: null },
		},
		data: { status: 'skipped', errorMessage: reason, statusUpdatedAt: new Date() },
	});

// A row claimed or sent in the meantime stays as it is, and so does one whose delivery is unknown: it has no
// scheduledFor.
export const updateUnsentEmailsToScheduled = async (rows: { id: string; scheduledFor: Date }[]) =>
	prisma.$transaction(
		rows.map((row) =>
			prisma.sentEmail.updateMany({
				where: {
					id: row.id,
					status: { in: ['skipped', 'scheduled', 'failed'] },
					scheduledFor: { not: null },
					providerMessageId: null,
				},
				data: {
					status: 'scheduled',
					scheduledFor: row.scheduledFor,
					sentAt: row.scheduledFor,
					attempts: 0,
					errorMessage: null,
					statusUpdatedAt: new Date(),
				},
			}),
		),
	);

export const updateSentEmail = async (
	id: string,
	data:
		| { status: SentEmailStatus; errorMessage: string | null; statusUpdatedAt: Date }
		| { providerMessageId: string | null; sentAt: Date },
) =>
	prisma.sentEmail.update({
		where: { id },
		data,
		select: { id: true },
	});

export const updateSentEmailStatusIfIn = async (
	id: string,
	currentStatuses: SentEmailStatus[],
	data: { status: SentEmailStatus; errorMessage: string | null; statusUpdatedAt: Date },
) =>
	prisma.sentEmail.updateMany({
		where: { id, status: { in: currentStatuses } },
		data,
	});

// Scheduled and skipped emails carry their planned time as sentAt, also once it has passed.
const buildSentWithinFilter = (days?: string): Prisma.SentEmailWhereInput | undefined => {
	const option = sentWithinDaysOptions.find(({ value }) => value === days);
	if (!option) {
		return undefined;
	}
	const now = new Date();

	return {
		sentAt: { gte: subDays(now, Number(option.value)), lte: now },
		NOT: { status: { in: ['scheduled', 'skipped'] } },
	};
};

const buildErrorFilter = (value?: string): Prisma.SentEmailWhereInput | undefined => {
	switch (value) {
		case 'with':
			// Also leaves out null, which SQL never counts as different from ''
			return { errorMessage: { not: '' } };
		case 'without':
			return { OR: [{ errorMessage: null }, { errorMessage: '' }] };
		default:
			return undefined;
	}
};

const buildSentEmailOrderBy = (query: SentEmailTableQuery): Prisma.SentEmailOrderByWithRelationInput[] => {
	const direction: Prisma.SortOrder = query.sortDirection === 'asc' ? 'asc' : 'desc';
	const sortBy = toSortKey(query.sortBy, [
		'id',
		'sentAt',
		'toEmail',
		'subject',
		'fromEmail',
		'type',
		'language',
		'status',
		'errorMessage',
		'contact',
	] as const);

	switch (sortBy) {
		case 'id':
			return [{ id: direction }];
		case 'sentAt':
			return [{ sentAt: direction }, { id: direction }];
		case 'toEmail':
			return [{ toEmail: direction }, { id: direction }];
		case 'subject':
			return [{ subject: direction }, { id: direction }];
		case 'fromEmail':
			return [{ fromEmail: direction }, { id: direction }];
		case 'type':
			return [{ type: direction }, { id: direction }];
		case 'language':
			return [{ language: direction }, { id: direction }];
		case 'errorMessage':
			return [{ errorMessage: { sort: direction, nulls: 'last' } }, { id: direction }];
		case 'status':
			return [{ status: direction }, { id: direction }];
		case 'contact':
			return [{ contact: { firstName: direction } }, { contact: { lastName: direction } }, { id: direction }];
		default:
			return [{ sentAt: 'desc' }, { id: 'desc' }];
	}
};

const isUniqueConstraintError = (error: unknown): boolean =>
	typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
