import { PayoutStatus, ProgramPermission, type PayoutInterval } from '@/generated/prisma/enums';
import { getSessionAuditContext } from '@/lib/audit/audit-context';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { getLocalPartnerFilterOption } from '@/modules/local-partners/local-partner.service';
import { getAccessiblePrograms } from '@/modules/program-access/program-access.service';
import type { UserSession } from '@/modules/users/user.types';
import { canReviewRecipient } from './recipient.permissions';
import type { RecipientReviewSource } from './recipient.repository.read';
import * as recipientRepository from './recipient.repository.read';
import * as recipientWriteRepository from './recipient.repository.write';
import { recipientReviewNoteSchema, type RecipientReviewNoteInput } from './recipient.schemas';
import { recipientStatusService } from './recipient.service';
import type {
	NeedsAttentionTableView,
	NeedsAttentionTableViewRow,
	RecipientReview,
	RecipientReviewHistoryEntry,
	RecipientReviewReason,
	RecipientTableQuery,
} from './recipient.types';

export const getRecipientReview = async (session: UserSession, recipientId: string): Promise<Result<RecipientReview>> => {
	try {
		const sourceResult = await findReviewableSource(session, recipientId);
		if (!sourceResult.success) {
			return sourceResult;
		}

		return resultOk({ reasons: getReviewReasons(sourceResult.data), history: toReviewHistory(sourceResult.data) });
	} catch (error) {
		console.error('Could not load recipient review', { recipientId, error });

		return resultFail('Could not load the review.');
	}
};

/** Returns null if the note was saved but the review could not be reloaded, so nobody saves the note again. */
export const addRecipientReviewNote = async (
	session: UserSession,
	input: RecipientReviewNoteInput,
): Promise<Result<RecipientReview | null>> => {
	const inputResult = recipientReviewNoteSchema.safeParse(input);
	if (!inputResult.success) {
		return resultFail('Invalid input.');
	}
	const note = inputResult.data;

	try {
		const sourceResult = await findReviewableSource(session, note.recipientId);
		if (!sourceResult.success) {
			return sourceResult;
		}

		const source = sourceResult.data;
		const timeline = buildReviewTimeline(source);
		const openCase = getOpenCase(timeline);
		if (note.action === 'flag' && source.flaggedForReview) {
			return resultFail('The recipient is already flagged for review.');
		}
		if (note.action === 'unflag' && !openCase) {
			return resultFail('The recipient is not flagged for review.');
		}
		// Someone else may have resolved the flag on screen, and a new one opened since
		if (note.action === 'unflag' && note.caseId && note.caseId !== openCase?.id) {
			return resultFail('The flag changed in the meantime. Please reopen the review.');
		}
		if (note.caseId && !timeline.cases.some(({ id }) => id === note.caseId)) {
			return resultFail('The flag this note is about was not found.');
		}

		const audit = getSessionAuditContext(session);
		const savedNote = await recipientWriteRepository.createRecipientReviewNote(audit, {
			...note,
			programId: source.programId,
			flagChangeCount: source.reviewNotes.filter(({ action }) => action !== 'note').length,
			caseId: getStoredCaseId(note, openCase),
			reviewedPayoutCount: note.action === 'unflag' ? getReachedPayouts(source).length : undefined,
			authorUserId: session.id,
			authorName: audit.actor.name ?? session.email ?? 'Unknown user',
		});

		if (!savedNote) {
			return resultFail('The review changed in the meantime. Please reopen it.');
		}

		const review = await getRecipientReview(session, note.recipientId);

		return resultOk(review.success ? review.data : null);
	} catch (error) {
		console.error('Could not save recipient review note', { recipientId: note.recipientId, error });

		return resultFail('Could not save the note. Please try again later.');
	}
};

export const getPaginatedNeedsAttentionTableView = async (
	userId: string,
	query: RecipientTableQuery,
): Promise<Result<NeedsAttentionTableView>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const programs = accessResult.data.filter(({ permission }) => permission === ProgramPermission.operator);
		const programFilterOptions = programs
			.map(({ programId, programName }) => ({ id: programId, name: programName }))
			.sort((left, right) => left.name.localeCompare(right.name));
		const selectedProgramId = query.programId?.trim();
		const programIds = programs
			.map(({ programId }) => programId)
			.filter((programId) => !selectedProgramId || programId === selectedProgramId);
		if (programIds.length === 0) {
			return resultOk({ tableRows: [], totalCount: 0, page: 1, programFilterOptions, localPartnerFilterOptions: [] });
		}

		const statusFilter = query.reviewStatus === 'resolved' || query.reviewStatus === 'all' ? query.reviewStatus : 'open';
		const overpaidRecipientIds = await findOverpaidRecipientIds(programIds);
		const sources = await recipientRepository.findRecipientReviewSources(
			programIds,
			overpaidRecipientIds,
			statusFilter !== 'open',
		);
		const rows = sources
			.flatMap(toNeedsAttentionRow)
			.filter(({ status }) => statusFilter === 'all' || status === statusFilter);
		const localPartnerFilterOptions = [
			...new Map(rows.map((row) => [row.localPartnerId, { id: row.localPartnerId, name: row.localPartnerName }])).values(),
		];
		const selectedLocalPartnerId = query.localPartnerId?.trim();
		// The filter stays applied when the other filters leave no rows of the partner, so it must stay visible too
		if (selectedLocalPartnerId && !localPartnerFilterOptions.some(({ id }) => id === selectedLocalPartnerId)) {
			const selectedResult = await getLocalPartnerFilterOption(
				selectedLocalPartnerId,
				programs.map(({ programId }) => programId),
			);
			if (!selectedResult.success) {
				return resultFail(selectedResult.error);
			}
			if (selectedResult.data) {
				localPartnerFilterOptions.push(selectedResult.data);
			}
		}
		localPartnerFilterOptions.sort((left, right) => left.name.localeCompare(right.name));
		const partnerRows = selectedLocalPartnerId
			? rows.filter(({ localPartnerId }) => localPartnerId === selectedLocalPartnerId)
			: rows;
		const searchedRows = filterRows(partnerRows, query.search);
		const sortedRows = sortRows(searchedRows, query);
		// Unflagging the last recipient of the last page leaves the requested page empty
		const page = Math.min(query.page, Math.max(1, Math.ceil(sortedRows.length / query.pageSize)));
		const skip = (page - 1) * query.pageSize;

		return resultOk({
			tableRows: sortedRows.slice(skip, skip + query.pageSize),
			totalCount: sortedRows.length,
			page,
			programFilterOptions,
			localPartnerFilterOptions,
		});
	} catch (error) {
		console.error('Could not load recipients that need attention', { error });

		return resultFail('Could not load recipients that need attention.');
	}
};

const findReviewableSource = async (session: UserSession, recipientId: string): Promise<Result<RecipientReviewSource>> => {
	const source = await recipientRepository.findRecipientReviewSource(recipientId);
	if (!source) {
		return resultFail('Recipient not found');
	}

	const accessResult = await getAccessiblePrograms(session.id);
	if (!accessResult.success) {
		return resultFail(accessResult.error);
	}
	if (!canReviewRecipient(source.programId, accessResult.data)) {
		return resultFail('Permission denied');
	}

	return resultOk(source);
};

const findOverpaidRecipientIds = async (programIds: string[]): Promise<string[]> => {
	const plans = await recipientRepository.findProgramPayoutPlans(programIds);
	const groups = await Promise.all(
		plans.flatMap((plan) => {
			const expected = getExpectedPayoutCount(plan);

			return expected === null ? [] : [recipientRepository.groupRecipientIdsWithPayoutsAbove(plan.id, expected)];
		}),
	);

	return groups.flat().map(({ recipientId }) => recipientId);
};

const getExpectedPayoutCount = (
	program: { programDurationInMonths: number; payoutInterval: PayoutInterval } | null,
): number | null => {
	if (!program) {
		return null;
	}
	const result = recipientStatusService.getExpectedIntervals(program.programDurationInMonths, program.payoutInterval);

	return result.success ? result.data : null;
};

type ReviewNote = RecipientReviewSource['reviewNotes'][number];

// Failed payouts never reached the recipient, so they do not count towards the expected payouts
const getReachedPayouts = (source: RecipientReviewSource) =>
	source.payouts.filter(({ status }) => status !== PayoutStatus.failed);

const getCountsSince = ({ countsSince, createdAt }: RecipientReviewSource['payouts'][number]): Date =>
	countsSince ?? createdAt;

/** The payout that put the recipient on the list, and since when it counts for them */
type AutomaticStart = { startedAt: number; payoutId: string };

type ReviewCase = {
	/** The flag note's id, or `automatic-<ms>-<payout id>` for a case the automatic check opened; stored on the case's notes */
	id: string;
	openedAt: Date | null;
	/** Null if only flagged manually */
	automaticStart: AutomaticStart | null;
	manual: boolean;
	flagNote: ReviewNote | null;
	notes: ReviewNote[];
	resolution: ReviewNote | null;
};

type ReviewTimeline = { cases: ReviewCase[]; looseNotes: ReviewNote[] };

const automaticCaseId = ({ startedAt, payoutId }: AutomaticStart) => `automatic-${startedAt}-${payoutId}`;

const parseAutomaticCaseId = (caseId: string | null): AutomaticStart | null => {
	const match = caseId?.match(/^automatic-(\d+)-(.+)$/);

	return match ? { startedAt: Number(match[1]), payoutId: match[2] } : null;
};

/**
 * A flag starts its own case and an unflag resolves the open one. The unflag is matched to its case by time, so its
 * id can name the automatic start instead: in a case opened by a manual flag, nothing else remembers that payout.
 */
const getStoredCaseId = (note: RecipientReviewNoteInput, openCase: ReviewCase | undefined): string | undefined => {
	switch (note.action) {
		case 'flag':
			return undefined;
		case 'unflag':
			return openCase?.automaticStart ? automaticCaseId(openCase.automaticStart) : openCase?.id;
		case 'note':
			return note.caseId ?? openCase?.id;
	}
};

/**
 * When the automatic rule put the recipient on the list: once the payouts exceed the plan, and again with each such
 * payout recorded, corrected from failed or moved to the recipient after an unflag. Starts that notes were saved
 * against are kept even when the payouts changed since, e.g. one marked failed, so those notes stay with their case.
 */
const getAutomaticStarts = (source: RecipientReviewSource, notes: ReviewNote[]): AutomaticStart[] => {
	const expectedPayoutCount = getExpectedPayoutCount(source.program);
	// In the order they started to count, as a late recorded payout can have an earlier payment date
	const recordedStarts = getReachedPayouts(source)
		.map((payout) => ({ startedAt: getCountsSince(payout).getTime(), payoutId: payout.id }))
		.sort((left, right) => left.startedAt - right.startedAt);
	const exceedingStarts = expectedPayoutCount === null ? [] : recordedStarts.slice(expectedPayoutCount);
	const referencedStarts = notes
		.flatMap(({ caseId }) => parseAutomaticCaseId(caseId) ?? [])
		.sort((left, right) => left.startedAt - right.startedAt);
	const unflagTimes = notes.filter(({ action }) => action === 'unflag').map(({ createdAt }) => createdAt.getTime());
	const candidates = [...referencedStarts, ...exceedingStarts].sort((left, right) => left.startedAt - right.startedAt);
	const findUnflagTime = (startedAt: number) => unflagTimes.find((time) => time >= startedAt);
	// Until the next unflag it is all one case, so the start its notes refer to wins, even over an earlier payout that
	// was only marked paid later
	const nextStartAfter = (time: number) => {
		const first = candidates.find(({ startedAt }) => startedAt > time);
		if (!first) {
			return undefined;
		}
		const resolvedAt = findUnflagTime(first.startedAt) ?? Number.POSITIVE_INFINITY;

		return referencedStarts.find(({ startedAt }) => startedAt > time && startedAt <= resolvedAt) ?? first;
	};

	const starts: AutomaticStart[] = [];
	let start = nextStartAfter(Number.NEGATIVE_INFINITY);
	while (start !== undefined) {
		starts.push(start);
		const resolvedAt = findUnflagTime(start.startedAt);
		start = resolvedAt === undefined ? undefined : nextStartAfter(resolvedAt);
	}

	return starts;
};

/**
 * Groups the notes into the stretches the recipient spent on the list, oldest first. A note that names its case
 * goes there; others, such as notes from before cases had ids, go to the case open when they were written.
 */
const buildReviewTimeline = (source: RecipientReviewSource): ReviewTimeline => {
	const notes = [...source.reviewNotes].sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
	const linkedNotes = notes.filter(({ action, caseId }) => action === 'note' && caseId);
	const automaticStarts = getAutomaticStarts(source, notes);
	// At the same moment, the automatic start comes first, so an unflag recorded with it resolves it
	const events = [
		...automaticStarts.map((start) => ({ at: start.startedAt, start, note: null })),
		...notes
			.filter((note) => !linkedNotes.includes(note))
			.map((note) => ({ at: note.createdAt.getTime(), start: null, note })),
	].sort((left, right) => left.at - right.at || (left.note ? 1 : 0) - (right.note ? 1 : 0));

	const cases: ReviewCase[] = [];
	const looseNotes: ReviewNote[] = [];
	let openCase: ReviewCase | null = null;
	const open = (id: string, openedAt: Date | null): ReviewCase => {
		const reviewCase: ReviewCase = {
			id,
			openedAt,
			automaticStart: null,
			manual: false,
			flagNote: null,
			notes: [],
			resolution: null,
		};
		cases.push(reviewCase);

		return reviewCase;
	};

	for (const { start, note } of events) {
		if (!note) {
			openCase ??= open(automaticCaseId(start), new Date(start.startedAt));
			openCase.automaticStart = start;
		} else if (note.action === 'flag' && !openCase?.manual) {
			openCase ??= open(note.id, note.createdAt);
			openCase.manual = true;
			openCase.flagNote = note;
		} else if (!openCase) {
			looseNotes.push(note);
		} else if (note.action === 'unflag') {
			openCase.resolution = note;
			openCase = null;
		} else {
			openCase.notes.push(note);
		}
	}

	// A flag set without a note, e.g. before notes existed
	if (source.flaggedForReview && !openCase?.manual) {
		openCase ??= open('manual-flag', null);
		openCase.manual = true;
	}

	for (const note of linkedNotes) {
		const writtenAt = note.createdAt.getTime();
		const reviewCase =
			cases.find(({ id }) => id === note.caseId) ??
			cases.find(
				({ openedAt, resolution }) =>
					openedAt && openedAt.getTime() <= writtenAt && (!resolution || resolution.createdAt.getTime() >= writtenAt),
			);
		if (reviewCase) {
			reviewCase.notes.push(note);
		} else {
			looseNotes.push(note);
		}
	}
	for (const reviewCase of cases) {
		reviewCase.notes.sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
	}
	looseNotes.sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());

	return { cases, looseNotes };
};

const getCaseReasons = (source: RecipientReviewSource, reviewCase: ReviewCase): RecipientReviewReason[] => {
	const resolvedAt = reviewCase.resolution?.createdAt;
	const reachedPayouts = getReachedPayouts(source);
	const payouts = resolvedAt ? reachedPayouts.filter((payout) => getCountsSince(payout) <= resolvedAt) : reachedPayouts;
	const expectedPayoutCount = getExpectedPayoutCount(source.program);
	const { automaticStart } = reviewCase;
	const addedBy = source.payouts.find(({ id }) => id === automaticStart?.payoutId);
	const tooManyPayouts: RecipientReviewReason | null =
		automaticStart && expectedPayoutCount !== null
			? {
					type: 'too-many-payouts',
					// Payouts can be changed after the unflag, but a resolved case keeps the count that was reviewed
					payoutCount: reviewCase.resolution?.reviewedPayoutCount ?? payouts.length,
					expectedPayoutCount,
					since: addedBy?.paymentAt ?? new Date(automaticStart.startedAt),
				}
			: null;
	const flagNote = reviewCase.flagNote;
	const manualFlag: RecipientReviewReason | null = reviewCase.manual
		? {
				type: 'manual-flag',
				note: flagNote?.text ?? null,
				authorName: flagNote?.authorName ?? null,
				since: flagNote?.createdAt ?? null,
			}
		: null;

	return [tooManyPayouts, manualFlag].filter((reason) => reason !== null);
};

const getOpenCase = ({ cases }: ReviewTimeline): ReviewCase | undefined => cases.find(({ resolution }) => !resolution);

const getReviewReasons = (source: RecipientReviewSource): RecipientReviewReason[] => {
	const openCase = getOpenCase(buildReviewTimeline(source));

	return openCase ? getCaseReasons(source, openCase) : [];
};

const toReviewNoteView = ({ id, action, text, authorName, createdAt }: ReviewNote) => ({
	id,
	action,
	text,
	authorName,
	createdAt,
});

const toReviewHistory = (source: RecipientReviewSource): RecipientReviewHistoryEntry[] => {
	const { cases, looseNotes } = buildReviewTimeline(source);
	const entries: { at: number; entry: RecipientReviewHistoryEntry }[] = [
		...cases.map((reviewCase) => ({
			// A case without a start time is the open one, so it belongs on top
			at: reviewCase.openedAt?.getTime() ?? Number.POSITIVE_INFINITY,
			entry: {
				type: 'case' as const,
				reviewCase: {
					id: reviewCase.id,
					status: reviewCase.resolution ? ('resolved' as const) : ('open' as const),
					reasons: getCaseReasons(source, reviewCase),
					openedAt: reviewCase.openedAt,
					notes: reviewCase.notes.map(toReviewNoteView).reverse(),
					resolution: reviewCase.resolution ? toReviewNoteView(reviewCase.resolution) : null,
				},
			},
		})),
		...looseNotes.map((note) => ({
			at: note.createdAt.getTime(),
			entry: { type: 'note' as const, note: toReviewNoteView(note) },
		})),
	];

	return entries.sort((left, right) => right.at - left.at).map(({ entry }) => entry);
};

const toNeedsAttentionRow = (source: RecipientReviewSource): NeedsAttentionTableViewRow[] => {
	const timeline = buildReviewTimeline(source);
	const reviewCase = getOpenCase(timeline) ?? timeline.cases.at(-1);
	if (!source.program || !reviewCase) {
		return [];
	}

	const resolution = reviewCase.resolution;
	const reasons = getCaseReasons(source, reviewCase);
	const isAutomatic = reasons.some(({ type }) => type !== 'manual-flag');
	const isManual = reasons.some(({ type }) => type === 'manual-flag');
	const sinceTimes = reasons.flatMap(({ since }) => (since ? [since.getTime()] : []));

	return [
		{
			id: source.id,
			recipientName: `${source.contact.firstName} ${source.contact.lastName}`.trim(),
			programId: source.program.id,
			programName: source.program.name,
			localPartnerId: source.localPartnerId,
			localPartnerName: source.localPartner.name,
			status: resolution ? 'resolved' : 'open',
			source: isAutomatic && isManual ? 'automatic-and-manual' : isAutomatic ? 'automatic' : 'manual',
			reasons,
			payoutsReceived: getReachedPayouts(source).length,
			payoutsTotal: getExpectedPayoutCount(source.program) ?? 0,
			since: sinceTimes.length > 0 ? new Date(Math.min(...sinceTimes)) : null,
			resolvedAt: resolution?.createdAt ?? null,
			resolvedByName: resolution?.authorName ?? null,
		},
	];
};

const filterRows = (rows: NeedsAttentionTableViewRow[], search: string): NeedsAttentionTableViewRow[] => {
	const term = search.trim().toLowerCase();
	if (!term) {
		return rows;
	}

	return rows.filter((row) =>
		[row.id, row.recipientName, row.programName, row.localPartnerName].some((value) => value.toLowerCase().includes(term)),
	);
};

const sortRows = (rows: NeedsAttentionTableViewRow[], query: RecipientTableQuery): NeedsAttentionTableViewRow[] => {
	const direction = query.sortDirection === 'asc' ? 1 : -1;
	const sortValue = (row: NeedsAttentionTableViewRow): string | number => {
		switch (query.sortBy) {
			case 'recipientName':
				return row.recipientName;
			case 'programName':
				return row.programName;
			case 'localPartnerName':
				return row.localPartnerName;
			case 'source':
				return row.source;
			case 'status':
				return row.status;
			case 'resolvedAt':
				return row.resolvedAt?.getTime() ?? 0;
			case 'payoutsReceived':
				return row.payoutsReceived - row.payoutsTotal;
			default:
				return row.since?.getTime() ?? 0;
		}
	};

	return [...rows].sort((left, right) => {
		const leftValue = sortValue(left);
		const rightValue = sortValue(right);
		const difference =
			typeof leftValue === 'number' && typeof rightValue === 'number'
				? leftValue - rightValue
				: String(leftValue).localeCompare(String(rightValue));

		return difference * direction;
	});
};
