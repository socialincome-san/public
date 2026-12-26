import { ProgramPermission, SurveyQuestionnaire, SurveyStatus, UserRole } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type { UserSession } from '@/modules/users/user.types';

const mockGetAccessiblePrograms = jest.fn();
const mockGetRecipientProgramAssignment = jest.fn();
const mockGetSurveyRecipients = jest.fn();
const mockCreateFirebaseSurveyUser = jest.fn();
const mockDeleteFirebaseUserByEmailIfExists = jest.fn();
const mockSynchronizeFirebaseSurveyUser = jest.fn();
const mockFindSurveyById = jest.fn();
const mockFindSurveyByRecipientId = jest.fn();
const mockFindSurveyByAccessEmail = jest.fn();
const mockFindSurveyByRecipientAndName = jest.fn();
const mockFindSurveySchedulesByProgramIds = jest.fn();
const mockFindCompletedSurveyImpactSource = jest.fn();
const mockCreateSurvey = jest.fn();
const mockCreateSurveyForActiveRecipient = jest.fn();
const mockFindExistingSurveyIdentities = jest.fn();
const mockGetRecipientFilterOption = jest.fn();
const mockFindSurveyTableSource = jest.fn();

jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: mockGetAccessiblePrograms,
}));

jest.mock('@/modules/recipients/recipient.service', () => ({
	getRecipientAuditContext: (id: string, source: string) =>
		Promise.resolve({ success: true, data: { actor: { type: 'recipient', id, name: 'Ada Lovelace' }, source } }),
	getRecipientFilterOption: mockGetRecipientFilterOption,
	getRecipientProgramAssignment: mockGetRecipientProgramAssignment,
	getSurveyRecipients: mockGetSurveyRecipients,
}));

jest.mock('@/modules/auth/auth.service', () => ({
	createFirebaseSurveyUser: mockCreateFirebaseSurveyUser,
	deleteFirebaseUserByEmailIfExists: mockDeleteFirebaseUserByEmailIfExists,
	synchronizeFirebaseSurveyUser: mockSynchronizeFirebaseSurveyUser,
}));

const mockUpdateSurvey = jest.fn();
const mockFindSurveyImpactFilterSource = jest.fn();

jest.mock('./survey.repository.write', () => ({
	createSurvey: mockCreateSurvey,
	createSurveyForActiveRecipient: mockCreateSurveyForActiveRecipient,
	updateSurvey: mockUpdateSurvey,
}));

jest.mock('./survey.repository.read', () => ({
	findSurveyById: mockFindSurveyById,
	findSurveyByRecipientId: mockFindSurveyByRecipientId,
	findSurveyByAccessEmail: mockFindSurveyByAccessEmail,
	findSurveyByRecipientAndName: mockFindSurveyByRecipientAndName,
	findSurveySchedulesByProgramIds: mockFindSurveySchedulesByProgramIds,
	findCompletedSurveyImpactSource: mockFindCompletedSurveyImpactSource,
	findSurveyTableSource: mockFindSurveyTableSource,
	findSurveyByIdAndRecipient: jest.fn(),
	findExistingSurveyIdentities: mockFindExistingSurveyIdentities,
	findSurveyImpactFilterSource: mockFindSurveyImpactFilterSource,
	findSurveyImpactStudySource: jest.fn(),
}));

jest.mock('@/lib/utils/now', () => ({
	now: () => new Date('2026-06-15T12:00:00.000Z'),
	nowMs: () => new Date('2026-06-15T12:00:00.000Z').getTime(),
}));

import {
	canReadSurveyAudit,
	createSurvey,
	generateSurveys,
	getPaginatedSurveyTableView,
	getSurvey,
	getSurveyImpactFilterOptions,
	getSurveyImpactMeasurements,
	getSurveySchedulesByProgramIds,
	getSurveysByRecipientId,
	saveSurveyChanges,
} from './survey.service';

const operator: UserSession = {
	type: 'user',
	id: 'user-1',
	gender: null,
	email: null,
	firstName: 'Max',
	lastName: 'Operator',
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
	tablePageSize: 10,
};

const expectSuccess = <T>(result: Result<T>): T => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const expectFailure = (result: Result<unknown>, error: string): void => {
	expect(result.success).toBe(false);
	if (result.success) {
		throw new Error('Expected failure');
	}
	expect(result.error).toBe(error);
};

const operatorAccess = [
	{
		programId: 'program-1',
		programName: 'Program One',
		permission: ProgramPermission.operator,
	},
];

const surveyPayload = {
	id: 'survey-1',
	name: 'Onboarding',
	questionnaire: SurveyQuestionnaire.onboarding,
	language: 'en',
	dueAt: new Date('2026-07-01T00:00:00.000Z'),
	completedAt: null,
	status: SurveyStatus.new,
	data: {},
	accessEmail: 'survey@example.org',
	accessPw: 'secret',
	recipientId: 'recipient-1',
	surveyScheduleId: null,
	createdAt: new Date('2026-06-01T00:00:00.000Z'),
	updatedAt: null,
};

describe('getPaginatedSurveyTableView recipient filter', () => {
	const query = { page: 1, pageSize: 10, search: '', recipientId: 'recipient-1' };

	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: operatorAccess });
		mockFindSurveyTableSource.mockResolvedValue({ surveys: [], totalCount: 0 });
	});

	test('filters by an accessible recipient and offers it as filter option', async () => {
		mockGetRecipientFilterOption.mockResolvedValue({ success: true, data: { id: 'recipient-1', name: 'Aminata Kamara' } });

		const data = expectSuccess(await getPaginatedSurveyTableView('user-1', query));

		expect(mockGetRecipientFilterOption).toHaveBeenCalledWith('recipient-1', ['program-1']);
		expect(mockFindSurveyTableSource).toHaveBeenCalledWith(expect.objectContaining({ recipientId: 'recipient-1' }));
		expect(data.recipientFilterOptions).toEqual([{ id: 'recipient-1', name: 'Aminata Kamara' }]);
	});

	test('ignores a recipient outside the operated programs', async () => {
		mockGetRecipientFilterOption.mockResolvedValue({ success: true, data: null });

		const data = expectSuccess(await getPaginatedSurveyTableView('user-1', query));

		expect(mockFindSurveyTableSource).toHaveBeenCalledWith(expect.objectContaining({ recipientId: undefined }));
		expect(data.recipientFilterOptions).toEqual([]);
	});

	test('returns no surveys without operator access', async () => {
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program One', permission: ProgramPermission.owner }],
		});

		const data = expectSuccess(await getPaginatedSurveyTableView('user-1', query));

		expect(data.tableRows).toEqual([]);
		expect(mockGetRecipientFilterOption).not.toHaveBeenCalled();
		expect(mockFindSurveyTableSource).not.toHaveBeenCalled();
	});
});

describe('survey CRUD and access', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: operatorAccess });
		mockGetRecipientProgramAssignment.mockResolvedValue({
			success: true,
			data: { id: 'recipient-1', programId: 'program-1' },
		});
		mockFindSurveyByAccessEmail.mockResolvedValue(null);
		mockFindSurveyByRecipientAndName.mockResolvedValue(null);
		mockSynchronizeFirebaseSurveyUser.mockResolvedValue({ success: true, data: undefined });
		mockCreateSurvey.mockResolvedValue(surveyPayload);
	});

	test('creates a survey after validation, operator access, uniqueness, and Firebase synchronization', async () => {
		const result = await createSurvey(operator, {
			name: ' Onboarding ',
			recipientId: 'recipient-1',
			questionnaire: SurveyQuestionnaire.onboarding,
			language: 'en',
			dueAt: new Date('2026-07-01T00:00:00.000Z'),
			status: SurveyStatus.new,
			accessEmail: 'survey@example.org',
			accessPw: 'secret',
		});

		expect(expectSuccess(result)).toEqual(surveyPayload);
		expect(mockSynchronizeFirebaseSurveyUser).toHaveBeenCalledWith({
			nextEmail: 'survey@example.org',
			nextPassword: 'secret',
		});
		expect(mockCreateSurvey).toHaveBeenCalledWith(
			{ actor: { type: 'user', id: 'user-1', name: 'Max Operator' }, source: 'portal' },
			expect.objectContaining({ name: 'Onboarding', recipientId: 'recipient-1', data: {} }),
		);
	});

	test('rejects invalid create input before persistence', async () => {
		const result = await createSurvey(operator, {
			name: '',
			recipientId: 'recipient-1',
			questionnaire: SurveyQuestionnaire.onboarding,
			language: 'en',
			dueAt: new Date('2026-07-01T00:00:00.000Z'),
			status: SurveyStatus.new,
			accessEmail: 'survey@example.org',
			accessPw: 'secret',
		});

		expectFailure(result, 'Invalid input.');
		expect(mockCreateSurvey).not.toHaveBeenCalled();
	});

	test('denies reads outside the survey program', async () => {
		mockFindSurveyById.mockResolvedValue({
			...surveyPayload,
			recipient: { program: { id: 'program-2' } },
		});

		expectFailure(await getSurvey('user-1', 'survey-1'), 'Access denied');
	});

	test('denies reads with only owner access, since the payload holds the access password', async () => {
		mockFindSurveyById.mockResolvedValue({ ...surveyPayload, recipient: { program: { id: 'program-1' } } });
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program One', permission: ProgramPermission.owner }],
		});

		expectFailure(await getSurvey('user-1', 'survey-1'), 'Access denied');
	});

	test('lets owner-level users read the audit history without the payload', async () => {
		mockFindSurveyById.mockResolvedValue({ ...surveyPayload, recipient: { program: { id: 'program-1' } } });
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program One', permission: ProgramPermission.owner }],
		});

		expect(expectSuccess(await canReadSurveyAudit('user-1', 'survey-1'))).toBe(true);
	});

	test('denies the audit history without access to the survey program', async () => {
		mockFindSurveyById.mockResolvedValue({ ...surveyPayload, recipient: { program: { id: 'program-2' } } });
		mockGetAccessiblePrograms.mockResolvedValue({
			success: true,
			data: [{ programId: 'program-1', programName: 'Program One', permission: ProgramPermission.owner }],
		});

		expectFailure(await canReadSurveyAudit('user-1', 'survey-1'), 'Access denied');
	});
});

describe('survey generation', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetAccessiblePrograms.mockResolvedValue({ success: true, data: operatorAccess });
		mockGetSurveyRecipients.mockResolvedValue({
			success: true,
			data: [{ id: 'recipient-1', programId: 'program-1', startDate: new Date('2026-01-01T00:00:00.000Z') }],
		});
		mockFindSurveySchedulesByProgramIds.mockResolvedValue([
			{
				id: 'schedule-1',
				programId: 'program-1',
				name: 'Onboarding',
				questionnaire: SurveyQuestionnaire.onboarding,
				dueInMonthsAfterStart: 1,
			},
		]);
		mockFindExistingSurveyIdentities.mockResolvedValue([]);
		mockCreateFirebaseSurveyUser.mockResolvedValue({ success: true, data: undefined });
		mockDeleteFirebaseUserByEmailIfExists.mockResolvedValue({ success: true, data: true });
		mockCreateSurveyForActiveRecipient.mockResolvedValue(null);
	});

	test('removes Firebase access and skips a recipient interrupted after preview', async () => {
		const result = await generateSurveys(operator);

		expect(expectSuccess(result).surveysCreated).toBe(0);
		expect(mockCreateSurveyForActiveRecipient).toHaveBeenCalledTimes(1);
		expect(mockDeleteFirebaseUserByEmailIfExists).toHaveBeenCalledTimes(1);
	});

	test('removes Firebase access when audited survey creation fails', async () => {
		mockCreateSurveyForActiveRecipient.mockRejectedValueOnce(new Error('Database unavailable'));

		expectFailure(await generateSurveys(operator), 'Failed to generate surveys');
		expect(mockDeleteFirebaseUserByEmailIfExists).toHaveBeenCalledTimes(1);
	});
});

describe('survey schedules and recipient lookup', () => {
	test('returns ordered survey schedules from the repository', async () => {
		const schedules = [
			{
				id: 'schedule-1',
				name: 'Onboarding',
				questionnaire: SurveyQuestionnaire.onboarding,
				dueInMonthsAfterStart: 0,
				programId: 'program-1',
				createdAt: new Date('2026-01-01T00:00:00.000Z'),
				updatedAt: null,
			},
		];
		mockFindSurveySchedulesByProgramIds.mockResolvedValue(schedules);

		expect(expectSuccess(await getSurveySchedulesByProgramIds(['program-1']))).toEqual(schedules);
		expect(mockFindSurveySchedulesByProgramIds).toHaveBeenCalledWith(['program-1']);
	});

	test('returns recipient surveys without changing their response shape', async () => {
		mockFindSurveyByRecipientId.mockResolvedValue([surveyPayload]);

		expect(expectSuccess(await getSurveysByRecipientId('recipient-1'))).toEqual([surveyPayload]);
	});
});

describe('survey impact aggregation', () => {
	test('aggregates single-choice answers and ignores unrelated questionnaire responses', async () => {
		mockFindCompletedSurveyImpactSource.mockResolvedValue([
			{
				data: { maritalStatusV1: 'married' },
				questionnaire: SurveyQuestionnaire.onboarding,
				recipientId: 'recipient-1',
				recipient: {
					programId: 'program-1',
					program: { country: { isoCode: 'SL' } },
				},
			},
			{
				data: { maritalStatusV1: 'widowed' },
				questionnaire: SurveyQuestionnaire.checkin,
				recipientId: 'recipient-2',
				recipient: {
					programId: 'program-1',
					program: { country: { isoCode: 'SL' } },
				},
			},
		]);

		const impact = expectSuccess(await getSurveyImpactMeasurements());
		const question = impact.questions.find((candidate) => candidate.name === 'maritalStatusV1');

		expect(impact).toEqual(
			expect.objectContaining({
				totalCompletedSurveys: 2,
				totalRecipients: 2,
				totalCountries: 1,
				totalPrograms: 1,
				totalQuestionnaires: 2,
			}),
		);
		expect(question?.answeredCount).toBe(2);
		expect(question?.surveyCount).toBe(2);
		expect(question?.options.find((option) => option.value === 'married')).toEqual({
			value: 'married',
			count: 1,
			percentage: 50,
		});
		expect(question?.options.find((option) => option.value === 'widowed')).toEqual({
			value: 'widowed',
			count: 1,
			percentage: 50,
		});
	});

	// Shifted in local time, as the service does
	const yearsAgo = (years: number) => {
		const date = new Date('2026-06-15T12:00:00.000Z');
		date.setFullYear(date.getFullYear() - years);

		return date;
	};

	test('keeps the scope apart from the filters, so a filter can only narrow it', async () => {
		mockFindCompletedSurveyImpactSource.mockResolvedValue([]);

		await getSurveyImpactMeasurements(
			{ programIds: ['program-2'] },
			{ programSlugs: ['program-one'], recipientAgeGroups: ['olderAdults'] },
		);

		expect(mockFindCompletedSurveyImpactSource).toHaveBeenCalledWith(
			{ programIds: ['program-2'] },
			{ programSlugs: ['program-one'], recipientBirthDateRanges: [{ lte: yearsAgo(56) }] },
		);
	});

	test('keeps recipients in their age group until the day before the next birthday', async () => {
		mockFindCompletedSurveyImpactSource.mockResolvedValue([]);

		await getSurveyImpactMeasurements({ recipientAgeGroups: ['youth', 'youngAdults', 'middleAged'] });

		// Each range starts where the next older group ends, so nobody aged 25, 35 or 55 falls between two groups
		expect(mockFindCompletedSurveyImpactSource).toHaveBeenCalledWith(
			{
				recipientBirthDateRanges: [
					{ gt: yearsAgo(26), lte: yearsAgo(16) },
					{ gt: yearsAgo(36), lte: yearsAgo(26) },
					{ gt: yearsAgo(56), lte: yearsAgo(36) },
				],
			},
			undefined,
		);
	});
});

describe('survey impact filter options', () => {
	const surveyOf = (focuses: { id: string; slug: string }[]) => ({
		questionnaire: SurveyQuestionnaire.onboarding,
		recipient: {
			localPartner: { focuses: focuses.map((focus) => ({ focus })) },
			program: { id: 'program-1', name: 'Program one', country: { isoCode: 'SL' } },
		},
	});
	const health = { id: 'focus-1', slug: 'health' };
	const education = { id: 'focus-2', slug: 'education' };

	test('offers every option with a completed survey', async () => {
		mockFindSurveyImpactFilterSource.mockResolvedValue([surveyOf([health, education])]);

		expect(expectSuccess(await getSurveyImpactFilterOptions())).toEqual({
			countries: [{ value: 'SL', label: 'SL' }],
			focuses: [
				{ value: 'focus-2', label: 'education' },
				{ value: 'focus-1', label: 'health' },
			],
			programs: [{ value: 'program-1', label: 'Program one' }],
			questionnaires: [{ value: 'onboarding', label: 'onboarding' }],
		});
		expect(mockFindSurveyImpactFilterSource).toHaveBeenCalledWith({});
	});

	test('leaves out the other focuses of a local partner inside the scope', async () => {
		mockFindSurveyImpactFilterSource.mockResolvedValue([surveyOf([health, education])]);

		const options = expectSuccess(await getSurveyImpactFilterOptions({ focusSlugs: ['health'] }));

		expect(options.focuses).toEqual([{ value: 'focus-1', label: 'health' }]);
		expect(mockFindSurveyImpactFilterSource).toHaveBeenCalledWith({ focusSlugs: ['health'] });
	});
});

describe('saveSurveyChanges', () => {
	test('attributes answers to the surveyed recipient', async () => {
		mockFindSurveyById.mockResolvedValue({ id: 'survey-1', recipientId: 'recipient-1' });
		mockUpdateSurvey.mockResolvedValue(surveyPayload);

		await saveSurveyChanges('survey-1', { data: { q1: 'yes' }, status: SurveyStatus.in_progress });

		expect(mockUpdateSurvey).toHaveBeenCalledWith(
			{ actor: { type: 'recipient', id: 'recipient-1', name: 'Ada Lovelace' }, source: 'website' },
			'survey-1',
			expect.objectContaining({ status: SurveyStatus.in_progress }),
		);
	});
});
