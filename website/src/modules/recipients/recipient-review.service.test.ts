import { PayoutInterval, PayoutStatus, ProgramPermission, UserRole } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type { UserSession } from '@/modules/users/user.types';
import type { RecipientReviewSource } from './recipient.repository.read';

const mockFindRecipientReviewSource = jest.fn();
const mockFindRecipientReviewSources = jest.fn();
const mockFindProgramPayoutPlans = jest.fn();
const mockGroupRecipientIdsWithPayoutsAbove = jest.fn();
const mockCreateRecipientReviewNote = jest.fn();
const mockGetAccessiblePrograms = jest.fn();
const mockGetLocalPartnerFilterOption = jest.fn();

jest.mock('./recipient.repository.read', () => ({
	findRecipientReviewSource: mockFindRecipientReviewSource,
	findRecipientReviewSources: mockFindRecipientReviewSources,
	findProgramPayoutPlans: mockFindProgramPayoutPlans,
	groupRecipientIdsWithPayoutsAbove: mockGroupRecipientIdsWithPayoutsAbove,
}));
jest.mock('./recipient.repository.write', () => ({
	createRecipientReviewNote: mockCreateRecipientReviewNote,
}));
jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: mockGetAccessiblePrograms,
}));
jest.mock('@/modules/local-partners/local-partner.service', () => ({
	getLocalPartnerFilterOption: mockGetLocalPartnerFilterOption,
}));
// The expected payout count comes from recipient.service; these keep its other dependencies out of the test
jest.mock('@/modules/auth/auth.service', () => ({}));
jest.mock('@/modules/programs/program-reference.service', () => ({}));
jest.mock('@/modules/surveys/survey-interruption.service', () => ({}));

import { addRecipientReviewNote, getPaginatedNeedsAttentionTableView, getRecipientReview } from './recipient-review.service';

const userSession: UserSession = {
	type: 'user',
	id: 'user-1',
	gender: null,
	email: 'a@example.org',
	firstName: 'Aminata',
	lastName: 'Kamara',
	language: null,
	street: null,
	number: null,
	city: null,
	zip: null,
	country: null,
	role: UserRole.user,
	activeOrganization: null,
	organizations: [],
	programs: [],
	hasAnyOperatorProgramAccess: true,
};

const payoutsOn = (count: number, createdAt = new Date('2026-01-01T00:00:00.000Z')) =>
	Array.from({ length: count }, (_, index) => ({
		id: `payout-${index + 1}`,
		paymentAt: new Date(Date.UTC(2023, index, 15)),
		createdAt,
		countsSince: null,
		status: PayoutStatus.paid,
	}));

type ReviewNote = RecipientReviewSource['reviewNotes'][number];
type SourceOverrides = Partial<Omit<RecipientReviewSource, 'reviewNotes'>> & {
	reviewNotes?: (Omit<ReviewNote, 'reviewedPayoutCount'> & Partial<ReviewNote>)[];
};

const makeSource = ({ reviewNotes = [], ...overrides }: SourceOverrides = {}): RecipientReviewSource => ({
	id: 'recipient-1',
	programId: 'program-1',
	localPartnerId: 'partner-1',
	flaggedForReview: false,
	contact: { firstName: 'Fatmata', lastName: 'Sesay' },
	program: { id: 'program-1', name: 'Program 1', programDurationInMonths: 36, payoutInterval: PayoutInterval.monthly },
	localPartner: { name: 'Partner 1' },
	payouts: payoutsOn(36),
	reviewNotes: reviewNotes.map((note) => ({ reviewedPayoutCount: null, ...note })),
	...overrides,
});

const expectSuccess = <T>(result: Result<T>): T => {
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const tableQuery = { page: 1, pageSize: 10, search: '' };

beforeEach(() => {
	jest.clearAllMocks();
	mockGetAccessiblePrograms.mockResolvedValue({
		success: true,
		data: [{ programId: 'program-1', programName: 'Program 1', permission: ProgramPermission.operator }],
	});
	mockCreateRecipientReviewNote.mockResolvedValue({ id: 'note-1' });
});

describe('getRecipientReview', () => {
	test('flags a recipient with more payouts than the program plans', async () => {
		mockFindRecipientReviewSource.mockResolvedValue(makeSource({ payouts: payoutsOn(40) }));

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{ type: 'too-many-payouts', payoutCount: 40, expectedPayoutCount: 36, since: new Date(Date.UTC(2023, 36, 15)) },
		]);
	});

	test('compares quarterly programs against their number of payouts, not months', async () => {
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				program: { id: 'program-1', name: 'P', programDurationInMonths: 36, payoutInterval: PayoutInterval.quarterly },
				payouts: payoutsOn(13),
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toMatchObject([{ type: 'too-many-payouts', payoutCount: 13, expectedPayoutCount: 12 }]);
	});

	test('keeps the automatic reason dismissed after an unflag until a further payout is recorded', async () => {
		const unflag = {
			id: 'note-1',
			action: 'unflag' as const,
			text: 'Duplicate import, refunded by the partner.',
			authorName: 'Aminata Kamara',
			createdAt: new Date('2026-02-01T00:00:00.000Z'),
			caseId: null,
		};
		mockFindRecipientReviewSource.mockResolvedValueOnce(makeSource({ payouts: payoutsOn(40), reviewNotes: [unflag] }));
		mockFindRecipientReviewSource.mockResolvedValueOnce(
			makeSource({
				payouts: [
					...payoutsOn(40),
					{
						id: 'later-payout',
						paymentAt: new Date(),
						createdAt: new Date('2026-03-01T00:00:00.000Z'),
						countsSince: null,
						status: PayoutStatus.paid,
					},
				],
				reviewNotes: [unflag],
			}),
		);

		expect(expectSuccess(await getRecipientReview(userSession, 'recipient-1')).reasons).toEqual([]);
		expect(expectSuccess(await getRecipientReview(userSession, 'recipient-1')).reasons).toMatchObject([
			{ type: 'too-many-payouts', payoutCount: 41 },
		]);
	});

	test.each([
		{ change: 'corrected from failed', payouts: 36, createdAt: new Date('2026-01-11T00:00:00.000Z') },
		// Recorded before every payout of the recipient it is moved to
		{ change: 'moved from another recipient', payouts: 36, createdAt: new Date('2025-06-01T00:00:00.000Z') },
		{ change: 'corrected above an exceeded plan', payouts: 40, createdAt: new Date('2026-01-11T00:00:00.000Z') },
	])('flags again when a payout recorded before an unflag is $change after it', async ({ payouts, createdAt }) => {
		const flag = {
			id: 'flag-1',
			action: 'flag' as const,
			text: 'Second phone number reported.',
			authorName: 'Jonas Meier',
			caseId: null,
			createdAt: new Date('2026-01-20T00:00:00.000Z'),
		};
		const unflag = {
			id: 'unflag-1',
			action: 'unflag' as const,
			text: 'Checked with the partner, all fine.',
			authorName: 'Aminata Kamara',
			caseId: 'flag-1',
			createdAt: new Date('2026-02-01T00:00:00.000Z'),
		};
		const changedPayout = {
			id: 'changed-payout',
			paymentAt: new Date('2026-01-10T00:00:00.000Z'),
			createdAt,
			countsSince: new Date('2026-03-01T00:00:00.000Z'),
			status: PayoutStatus.paid,
		};
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({ payouts: [...payoutsOn(payouts), changedPayout], reviewNotes: [unflag, flag] }),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{
				type: 'too-many-payouts',
				payoutCount: payouts + 1,
				expectedPayoutCount: 36,
				since: changedPayout.paymentAt,
			},
		]);
	});

	test('keeps the reviewed count of a resolved flag when a payout is marked failed and paid again after it', async () => {
		const extraPayout = {
			id: 'extra-payout',
			paymentAt: new Date('2026-01-15T00:00:00.000Z'),
			createdAt: new Date('2026-01-16T00:00:00.000Z'),
			countsSince: null,
			status: PayoutStatus.paid,
		};
		mockFindRecipientReviewSource.mockResolvedValue(makeSource({ payouts: [...payoutsOn(36), extraPayout] }));
		const text = 'Checked with the partner, all fine.';
		await addRecipientReviewNote(userSession, { recipientId: 'recipient-1', action: 'unflag', text });
		const caseId = `automatic-${extraPayout.createdAt.getTime()}-extra-payout`;
		expect(mockCreateRecipientReviewNote).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ caseId, reviewedPayoutCount: 37 }),
		);

		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				payouts: [...payoutsOn(36), { ...extraPayout, countsSince: new Date('2026-03-01T00:00:00.000Z') }],
				reviewNotes: [
					{
						id: 'unflag-1',
						action: 'unflag',
						text,
						authorName: 'Aminata Kamara',
						createdAt: new Date('2026-02-01T00:00:00.000Z'),
						caseId,
						reviewedPayoutCount: 37,
					},
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.history).toMatchObject([
			{ type: 'case', reviewCase: { status: 'open', reasons: [{ payoutCount: 37 }] } },
			{ type: 'case', reviewCase: { status: 'resolved', reasons: [{ payoutCount: 37 }] } },
		]);
	});

	test('dates a flag added again after an unflag by the payout that added it, not the first extra one', async () => {
		const unflag = {
			id: 'note-1',
			action: 'unflag' as const,
			text: 'Duplicate import, refunded by the partner.',
			authorName: 'Aminata Kamara',
			caseId: 'automatic-1767225600000-payout-37',
			createdAt: new Date('2026-02-01T00:00:00.000Z'),
		};
		const laterPayout = {
			id: 'later-payout',
			paymentAt: new Date('2026-11-15T00:00:00.000Z'),
			createdAt: new Date('2026-11-16T00:00:00.000Z'),
			countsSince: null,
			status: PayoutStatus.paid,
		};
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({ payouts: [...payoutsOn(37), laterPayout], reviewNotes: [unflag] }),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{ type: 'too-many-payouts', payoutCount: 38, expectedPayoutCount: 36, since: laterPayout.paymentAt },
		]);
	});

	test('dates a flag added again by the payout recorded last, even if its payment date is earlier', async () => {
		const unflag = {
			id: 'note-1',
			action: 'unflag' as const,
			text: 'Duplicate import, refunded by the partner.',
			authorName: 'Aminata Kamara',
			caseId: 'automatic-1767225600000-payout-37',
			createdAt: new Date('2026-02-01T00:00:00.000Z'),
		};
		const backdatedPayout = {
			id: 'backdated-payout',
			paymentAt: new Date('2022-12-15T00:00:00.000Z'),
			createdAt: new Date('2026-11-16T00:00:00.000Z'),
			countsSince: null,
			status: PayoutStatus.paid,
		};
		// Ordered by payment date, as the repository returns them
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({ payouts: [backdatedPayout, ...payoutsOn(37)], reviewNotes: [unflag] }),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{ type: 'too-many-payouts', payoutCount: 38, expectedPayoutCount: 36, since: backdatedPayout.paymentAt },
		]);
	});

	test('dates a flag by its own payout when an earlier payout was marked failed since', async () => {
		const addedBy = {
			id: 'added-by',
			paymentAt: new Date('2026-01-20T00:00:00.000Z'),
			createdAt: new Date('2026-02-01T00:00:00.000Z'),
			countsSince: null,
			status: PayoutStatus.paid,
		};
		const payouts = payoutsOn(36).map((payout, index) =>
			index === 4 ? { ...payout, status: PayoutStatus.failed } : payout,
		);
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				payouts: [...payouts, addedBy],
				reviewNotes: [
					{
						id: 'note-1',
						action: 'note',
						text: 'Asked the partner about the extra payout.',
						authorName: 'Aminata Kamara',
						caseId: `automatic-${addedBy.createdAt.getTime()}-added-by`,
						createdAt: new Date('2026-02-02T00:00:00.000Z'),
					},
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{ type: 'too-many-payouts', payoutCount: 36, expectedPayoutCount: 36, since: addedBy.paymentAt },
		]);
	});

	test('dates a flag by its paid payout, not by a failed one recorded at the same time', async () => {
		const recordedAt = new Date('2026-02-01T00:00:00.000Z');
		const failedPayout = {
			id: 'failed-payout',
			paymentAt: new Date('2026-01-10T00:00:00.000Z'),
			createdAt: recordedAt,
			countsSince: null,
			status: PayoutStatus.failed,
		};
		const addedBy = {
			id: 'added-by',
			paymentAt: new Date('2026-01-20T00:00:00.000Z'),
			createdAt: recordedAt,
			countsSince: null,
			status: PayoutStatus.paid,
		};
		const payouts = payoutsOn(36).map((payout, index) =>
			index === 4 ? { ...payout, status: PayoutStatus.failed } : payout,
		);
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				payouts: [...payouts, failedPayout, addedBy],
				reviewNotes: [
					{
						id: 'note-1',
						action: 'note',
						text: 'Asked the partner about the extra payout.',
						authorName: 'Aminata Kamara',
						caseId: `automatic-${recordedAt.getTime()}-added-by`,
						createdAt: new Date('2026-02-02T00:00:00.000Z'),
					},
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{ type: 'too-many-payouts', payoutCount: 36, expectedPayoutCount: 36, since: addedBy.paymentAt },
		]);
	});

	test('keeps the payout that added a flag when an earlier failed payout is marked paid since', async () => {
		const correctedPayout = {
			id: 'corrected',
			paymentAt: new Date('2026-01-10T00:00:00.000Z'),
			createdAt: new Date('2026-01-11T00:00:00.000Z'),
			countsSince: null,
			status: PayoutStatus.paid,
		};
		const addedBy = {
			id: 'added-by',
			paymentAt: new Date('2026-01-31T00:00:00.000Z'),
			createdAt: new Date('2026-02-01T00:00:00.000Z'),
			countsSince: null,
			status: PayoutStatus.paid,
		};
		const caseId = `automatic-${addedBy.createdAt.getTime()}-added-by`;
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				payouts: [...payoutsOn(36), correctedPayout, addedBy],
				reviewNotes: [
					{
						id: 'note-1',
						action: 'note',
						text: 'Asked the partner about the extra payout.',
						authorName: 'Aminata Kamara',
						caseId,
						createdAt: new Date('2026-02-02T00:00:00.000Z'),
					},
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{ type: 'too-many-payouts', payoutCount: 38, expectedPayoutCount: 36, since: addedBy.paymentAt },
		]);
		await expect(
			addRecipientReviewNote(userSession, {
				recipientId: 'recipient-1',
				action: 'unflag',
				text: 'The extra payout is refunded.',
				caseId,
			}),
		).resolves.toMatchObject({ success: true });
	});

	test('keeps the payout that added a flag when an earlier one of its batch is marked failed', async () => {
		const recordedAt = new Date('2026-02-01T00:00:00.000Z');
		const batchPayout = (id: string, day: number, status: PayoutStatus = PayoutStatus.paid) => ({
			id,
			paymentAt: new Date(Date.UTC(2026, 0, day)),
			createdAt: recordedAt,
			countsSince: null,
			status,
		});
		const addedBy = batchPayout('added-by', 20);
		mockFindRecipientReviewSource.mockResolvedValueOnce(
			makeSource({ payouts: [...payoutsOn(35), batchPayout('earlier', 10), addedBy] }),
		);
		const [entry] = expectSuccess(await getRecipientReview(userSession, 'recipient-1')).history;
		const caseId = entry.type === 'case' ? entry.reviewCase.id : null;
		expect(caseId).toBe(`automatic-${recordedAt.getTime()}-added-by`);

		mockFindRecipientReviewSource.mockResolvedValueOnce(
			makeSource({
				payouts: [...payoutsOn(35), batchPayout('earlier', 10, PayoutStatus.failed), addedBy],
				reviewNotes: [
					{
						id: 'note-1',
						action: 'note',
						text: 'Asked the partner about the extra payout.',
						authorName: 'Aminata Kamara',
						caseId,
						createdAt: new Date('2026-02-02T00:00:00.000Z'),
					},
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{ type: 'too-many-payouts', payoutCount: 36, expectedPayoutCount: 36, since: addedBy.paymentAt },
		]);
		expect(review.history).toMatchObject([{ type: 'case', reviewCase: { id: caseId, notes: [{ id: 'note-1' }] } }]);
	});

	test('keeps notes and the unflag with an automatic flag after its extra payout was marked failed', async () => {
		const caseId = 'automatic-1767225600000-failed-payout';
		const failedPayout = {
			id: 'failed-payout',
			paymentAt: new Date('2026-01-15T00:00:00.000Z'),
			createdAt: new Date('2026-01-01T00:00:00.000Z'),
			countsSince: null,
			status: PayoutStatus.failed,
		};
		const note = (id: string, action: 'note' | 'unflag', createdAt: string) => ({
			id,
			action,
			text: `${action} on the automatic flag`,
			authorName: 'Aminata Kamara',
			caseId,
			createdAt: new Date(createdAt),
		});
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				payouts: [...payoutsOn(36), failedPayout],
				reviewNotes: [
					note('note-2', 'unflag', '2026-02-02T00:00:00.000Z'),
					note('note-1', 'note', '2026-02-01T00:00:00.000Z'),
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([]);
		expect(review.history).toMatchObject([
			{
				type: 'case',
				reviewCase: {
					id: caseId,
					status: 'resolved',
					// Dated by the payout that added the flag, although it failed since
					reasons: [{ type: 'too-many-payouts', payoutCount: 36, expectedPayoutCount: 36, since: failedPayout.paymentAt }],
					notes: [{ id: 'note-1' }],
					resolution: { id: 'note-2' },
				},
			},
		]);
	});

	test('shows the note of the latest manual flag as its reason', async () => {
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				flaggedForReview: true,
				reviewNotes: [
					{
						id: 'note-2',
						action: 'flag',
						text: 'Second phone number reported.',
						authorName: 'Jonas Meier',
						createdAt: new Date('2026-12-10T00:00:00.000Z'),
						caseId: null,
					},
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toEqual([
			{
				type: 'manual-flag',
				note: 'Second phone number reported.',
				authorName: 'Jonas Meier',
				since: new Date('2026-12-10T00:00:00.000Z'),
			},
		]);
	});

	test('groups the history into flags with their notes and the unflag that resolved them, newest first', async () => {
		const note = (id: string, action: 'flag' | 'unflag' | 'note', day: number, caseId: string | null = null) => ({
			id,
			action,
			text: `${action} note number ${id}`,
			authorName: 'Jonas Meier',
			caseId,
			createdAt: new Date(Date.UTC(2026, 11, day)),
		});
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				payouts: [
					...payoutsOn(36),
					{
						id: 'later-payout',
						paymentAt: new Date(),
						createdAt: new Date(Date.UTC(2026, 11, 10)),
						countsSince: null,
						status: PayoutStatus.paid,
					},
				],
				reviewNotes: [
					note('6', 'note', 12, '2'),
					note('5', 'note', 11, 'automatic-1796860800000-later-payout'),
					note('4', 'unflag', 5),
					note('3', 'note', 4),
					note('2', 'flag', 3),
					note('1', 'note', 1),
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.reasons).toMatchObject([{ type: 'too-many-payouts', payoutCount: 37 }]);
		expect(
			review.history.map((entry) =>
				entry.type === 'note'
					? entry.note.id
					: {
							status: entry.reviewCase.status,
							reasons: entry.reviewCase.reasons.map(({ type }) => type),
							notes: entry.reviewCase.notes.map(({ id }) => id),
							resolution: entry.reviewCase.resolution?.id ?? null,
						},
			),
		).toEqual([
			{ status: 'open', reasons: ['too-many-payouts'], notes: ['5'], resolution: null },
			{ status: 'resolved', reasons: ['manual-flag'], notes: ['6', '3'], resolution: '4' },
			'1',
		]);
	});

	test('denies users without operator access to the program', async () => {
		mockFindRecipientReviewSource.mockResolvedValue(makeSource({ programId: 'program-2' }));

		expect(await getRecipientReview(userSession, 'recipient-1')).toEqual({
			success: false,
			error: 'Permission denied',
			status: undefined,
		});
	});
});

describe('addRecipientReviewNote', () => {
	test('stores the note with its author', async () => {
		mockFindRecipientReviewSource.mockResolvedValue(makeSource());

		expectSuccess(
			await addRecipientReviewNote(userSession, {
				recipientId: 'recipient-1',
				action: 'flag',
				text: 'Second phone number reported.',
			}),
		);

		expect(mockCreateRecipientReviewNote).toHaveBeenCalledWith(
			{ actor: { type: 'user', id: 'user-1', name: 'Aminata Kamara' }, source: 'portal' },
			{
				recipientId: 'recipient-1',
				action: 'flag',
				text: 'Second phone number reported.',
				programId: 'program-1',
				flagChangeCount: 0,
				authorUserId: 'user-1',
				authorName: 'Aminata Kamara',
			},
		);
	});

	test('stores a note under the flag it names, and an unflag under the open flag', async () => {
		const flag = {
			id: 'flag-1',
			action: 'flag' as const,
			text: 'Second phone number reported.',
			authorName: 'Jonas Meier',
			caseId: null,
			createdAt: new Date('2026-12-01T00:00:00.000Z'),
		};
		mockFindRecipientReviewSource.mockResolvedValue(makeSource({ flaggedForReview: true, reviewNotes: [flag] }));
		const text = 'Checked with the partner, all fine.';

		await addRecipientReviewNote(userSession, { recipientId: 'recipient-1', action: 'note', text, caseId: 'flag-1' });
		await addRecipientReviewNote(userSession, { recipientId: 'recipient-1', action: 'unflag', text });
		const unknown = await addRecipientReviewNote(userSession, {
			recipientId: 'recipient-1',
			action: 'note',
			text,
			caseId: 'flag-2',
		});

		const audit = { actor: { type: 'user', id: 'user-1', name: 'Aminata Kamara' }, source: 'portal' };
		const author = { programId: 'program-1', flagChangeCount: 1, authorUserId: 'user-1', authorName: 'Aminata Kamara' };
		expect(mockCreateRecipientReviewNote).toHaveBeenNthCalledWith(1, audit, {
			recipientId: 'recipient-1',
			action: 'note',
			text,
			caseId: 'flag-1',
			...author,
		});
		expect(mockCreateRecipientReviewNote).toHaveBeenNthCalledWith(2, audit, {
			recipientId: 'recipient-1',
			action: 'unflag',
			text,
			caseId: 'flag-1',
			reviewedPayoutCount: 36,
			...author,
		});
		expect(unknown).toMatchObject({ success: false, error: 'The flag this note is about was not found.' });
	});

	test('keeps the automatic reason of a manually opened flag when its payout is marked failed after the unflag', async () => {
		const flag = {
			id: 'flag-1',
			action: 'flag' as const,
			text: 'Second phone number reported.',
			authorName: 'Jonas Meier',
			caseId: null,
			createdAt: new Date('2026-02-01T00:00:00.000Z'),
		};
		const extraPayout = {
			id: 'extra-payout',
			paymentAt: new Date('2026-02-15T00:00:00.000Z'),
			createdAt: new Date('2026-02-16T00:00:00.000Z'),
			countsSince: null,
			status: PayoutStatus.paid,
		};
		const caseId = `automatic-${extraPayout.createdAt.getTime()}-extra-payout`;
		const text = 'Checked with the partner, all fine.';
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({ flaggedForReview: true, payouts: [...payoutsOn(36), extraPayout], reviewNotes: [flag] }),
		);

		await addRecipientReviewNote(userSession, { recipientId: 'recipient-1', action: 'unflag', text, caseId: 'flag-1' });

		expect(mockCreateRecipientReviewNote).toHaveBeenCalledWith(
			expect.anything(),
			expect.objectContaining({ action: 'unflag', caseId }),
		);

		const note = { text, authorName: 'Aminata Kamara' };
		mockFindRecipientReviewSource.mockResolvedValue(
			makeSource({
				payouts: [...payoutsOn(36), { ...extraPayout, status: PayoutStatus.failed }],
				reviewNotes: [
					flag,
					{ ...note, id: 'note-1', action: 'note', caseId: 'flag-1', createdAt: new Date('2026-02-17T00:00:00.000Z') },
					{ ...note, id: 'unflag-1', action: 'unflag', caseId, createdAt: new Date('2026-02-18T00:00:00.000Z') },
				],
			}),
		);

		const review = expectSuccess(await getRecipientReview(userSession, 'recipient-1'));

		expect(review.history).toMatchObject([
			{
				type: 'case',
				reviewCase: {
					id: 'flag-1',
					status: 'resolved',
					reasons: [{ type: 'too-many-payouts', since: extraPayout.paymentAt }, { type: 'manual-flag' }],
					notes: [{ id: 'note-1' }],
					resolution: { id: 'unflag-1' },
				},
			},
		]);
		expect(review.history).toHaveLength(1);
	});

	test('reports a review that changed before the write instead of saving the note', async () => {
		mockFindRecipientReviewSource.mockResolvedValue(makeSource());
		mockCreateRecipientReviewNote.mockResolvedValue(null);

		const result = await addRecipientReviewNote(userSession, {
			recipientId: 'recipient-1',
			action: 'flag',
			text: 'Second phone number reported.',
		});

		expect(result).toMatchObject({ success: false, error: 'The review changed in the meantime. Please reopen it.' });
	});

	test('reports a saved note as saved when the review cannot be reloaded', async () => {
		mockFindRecipientReviewSource.mockResolvedValueOnce(makeSource());
		mockFindRecipientReviewSource.mockResolvedValueOnce(null);

		const result = await addRecipientReviewNote(userSession, {
			recipientId: 'recipient-1',
			action: 'flag',
			text: 'Second phone number reported.',
		});

		expect(mockCreateRecipientReviewNote).toHaveBeenCalledTimes(1);
		expect(result).toEqual({ success: true, data: null });
	});

	test('rejects notes shorter than the minimum', async () => {
		const result = await addRecipientReviewNote(userSession, { recipientId: 'recipient-1', action: 'note', text: 'ok' });

		expect(result.success).toBe(false);
		expect(mockCreateRecipientReviewNote).not.toHaveBeenCalled();
	});

	test('rejects unflagging a recipient that is not flagged', async () => {
		mockFindRecipientReviewSource.mockResolvedValue(makeSource());

		const result = await addRecipientReviewNote(userSession, {
			recipientId: 'recipient-1',
			action: 'unflag',
			text: 'Nothing to see here, all good.',
		});

		expect(result).toMatchObject({ success: false, error: 'The recipient is not flagged for review.' });
		expect(mockCreateRecipientReviewNote).not.toHaveBeenCalled();
	});

	test('rejects an unflag of a flag that is no longer the open one', async () => {
		const flag = {
			id: 'flag-2',
			action: 'flag' as const,
			text: 'Second phone number reported.',
			authorName: 'Jonas Meier',
			caseId: null,
			createdAt: new Date('2026-12-01T00:00:00.000Z'),
		};
		mockFindRecipientReviewSource.mockResolvedValue(makeSource({ flaggedForReview: true, reviewNotes: [flag] }));

		const result = await addRecipientReviewNote(userSession, {
			recipientId: 'recipient-1',
			action: 'unflag',
			text: 'Checked with the partner, all fine.',
			caseId: 'flag-1',
		});

		expect(result).toMatchObject({ success: false, error: 'The flag changed in the meantime. Please reopen the review.' });
		expect(mockCreateRecipientReviewNote).not.toHaveBeenCalled();
	});

	test('does not write without operator access', async () => {
		mockFindRecipientReviewSource.mockResolvedValue(makeSource({ programId: 'program-2' }));

		const result = await addRecipientReviewNote(userSession, {
			recipientId: 'recipient-1',
			action: 'flag',
			text: 'Second phone number reported.',
		});

		expect(result).toMatchObject({ success: false, error: 'Permission denied' });
		expect(mockCreateRecipientReviewNote).not.toHaveBeenCalled();
	});
});

describe('getPaginatedNeedsAttentionTableView', () => {
	test('lists automatically and manually flagged recipients of operated programs', async () => {
		mockFindProgramPayoutPlans.mockResolvedValue([
			{ id: 'program-1', programDurationInMonths: 36, payoutInterval: PayoutInterval.monthly },
		]);
		mockGroupRecipientIdsWithPayoutsAbove.mockResolvedValue([{ recipientId: 'recipient-1' }]);
		mockFindRecipientReviewSources.mockResolvedValue([
			makeSource({ payouts: payoutsOn(40) }),
			makeSource({ id: 'recipient-2', flaggedForReview: true, payouts: payoutsOn(10) }),
			makeSource({ id: 'recipient-3', flaggedForReview: true, payouts: payoutsOn(37) }),
		]);

		const view = expectSuccess(await getPaginatedNeedsAttentionTableView('user-1', tableQuery));

		expect(mockGroupRecipientIdsWithPayoutsAbove).toHaveBeenCalledWith('program-1', 36);
		expect(mockFindRecipientReviewSources).toHaveBeenCalledWith(['program-1'], ['recipient-1'], false);
		expect(view.totalCount).toBe(3);
		expect(Object.fromEntries(view.tableRows.map((row) => [row.id, row.source]))).toEqual({
			'recipient-1': 'automatic',
			'recipient-2': 'manual',
			'recipient-3': 'automatic-and-manual',
		});
		expect(view.tableRows.find((row) => row.id === 'recipient-1')).toMatchObject({
			payoutsReceived: 40,
			payoutsTotal: 36,
		});
	});

	test('lists only open cases unless the status filter asks for resolved ones', async () => {
		mockFindProgramPayoutPlans.mockResolvedValue([]);
		const flag = {
			id: 'note-1',
			action: 'flag' as const,
			text: 'Second phone number reported.',
			authorName: 'Jonas Meier',
			createdAt: new Date('2026-12-01T00:00:00.000Z'),
			caseId: null,
		};
		const unflag = {
			id: 'note-2',
			action: 'unflag' as const,
			text: 'Checked with the partner, the number is the same person.',
			authorName: 'Aminata Kamara',
			createdAt: new Date('2026-12-05T00:00:00.000Z'),
			caseId: null,
		};
		mockFindRecipientReviewSources.mockResolvedValue([
			makeSource({ id: 'open-1', flaggedForReview: true, reviewNotes: [flag] }),
			makeSource({ id: 'resolved-1', reviewNotes: [unflag, flag] }),
		]);

		const open = expectSuccess(await getPaginatedNeedsAttentionTableView('user-1', tableQuery));
		const resolved = expectSuccess(
			await getPaginatedNeedsAttentionTableView('user-1', { ...tableQuery, reviewStatus: 'resolved' }),
		);
		const all = expectSuccess(await getPaginatedNeedsAttentionTableView('user-1', { ...tableQuery, reviewStatus: 'all' }));

		expect(open.tableRows.map(({ id }) => id)).toEqual(['open-1']);
		expect(mockFindRecipientReviewSources).toHaveBeenLastCalledWith(['program-1'], [], true);
		expect(resolved.tableRows).toEqual([
			expect.objectContaining({
				id: 'resolved-1',
				status: 'resolved',
				source: 'manual',
				reasons: [{ type: 'manual-flag', note: flag.text, authorName: 'Jonas Meier', since: flag.createdAt }],
				resolvedAt: unflag.createdAt,
				resolvedByName: 'Aminata Kamara',
			}),
		]);
		expect(all.totalCount).toBe(2);
	});

	test('filters by local partner and offers the partners of the listed recipients', async () => {
		mockFindProgramPayoutPlans.mockResolvedValue([]);
		mockFindRecipientReviewSources.mockResolvedValue([
			makeSource({ id: 'recipient-1', flaggedForReview: true }),
			makeSource({
				id: 'recipient-2',
				flaggedForReview: true,
				localPartnerId: 'partner-2',
				localPartner: { name: 'Alpha' },
			}),
		]);

		const view = expectSuccess(
			await getPaginatedNeedsAttentionTableView('user-1', { ...tableQuery, localPartnerId: 'partner-2' }),
		);

		expect(view.tableRows.map(({ id }) => id)).toEqual(['recipient-2']);
		expect(view.localPartnerFilterOptions).toEqual([
			{ id: 'partner-2', name: 'Alpha' },
			{ id: 'partner-1', name: 'Partner 1' },
		]);
	});

	test('keeps offering the selected local partner when the other filters leave none of its recipients', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: ['program-1', 'program-2'].map((programId) => ({
				programId,
				programName: programId,
				permission: ProgramPermission.operator,
			})),
		});
		mockFindProgramPayoutPlans.mockResolvedValue([]);
		mockFindRecipientReviewSources.mockResolvedValue([makeSource({ flaggedForReview: true })]);
		mockGetLocalPartnerFilterOption.mockResolvedValue({ success: true, data: { id: 'partner-2', name: 'Alpha' } });

		const view = expectSuccess(
			await getPaginatedNeedsAttentionTableView('user-1', {
				...tableQuery,
				programId: 'program-1',
				localPartnerId: 'partner-2',
			}),
		);

		expect(mockGetLocalPartnerFilterOption).toHaveBeenCalledWith('partner-2', ['program-1', 'program-2']);
		expect(view.tableRows).toEqual([]);
		expect(view.localPartnerFilterOptions).toEqual([
			{ id: 'partner-2', name: 'Alpha' },
			{ id: 'partner-1', name: 'Partner 1' },
		]);
	});

	test('shows the last page when the requested one is past the end', async () => {
		mockFindProgramPayoutPlans.mockResolvedValue([]);
		mockFindRecipientReviewSources.mockResolvedValue(
			Array.from({ length: 10 }, (_, index) => makeSource({ id: `recipient-${index}`, flaggedForReview: true })),
		);

		const view = expectSuccess(await getPaginatedNeedsAttentionTableView('user-1', { ...tableQuery, page: 2 }));

		expect(view).toMatchObject({ page: 1, totalCount: 10 });
		expect(view.tableRows).toHaveLength(10);
	});

	test('returns no rows for a program filter the user does not operate', async () => {
		const view = expectSuccess(
			await getPaginatedNeedsAttentionTableView('user-1', { ...tableQuery, programId: 'program-2' }),
		);

		expect(view.tableRows).toEqual([]);
		expect(mockFindRecipientReviewSources).not.toHaveBeenCalled();
	});
});
