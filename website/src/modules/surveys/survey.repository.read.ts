import { Prisma, SurveyStatus } from '@/generated/prisma/client';
import { prisma } from '@/lib/database/prisma';
import { toSortKey } from '@/lib/utils/to-sort-key';
import type { SurveyImpactQuery, SurveyTableQuery } from './survey.types';

export const findSurveyTableSource = async ({
	programIds,
	recipientId,
	query,
	upcomingRange,
}: {
	programIds: string[];
	recipientId: string | undefined;
	query: SurveyTableQuery;
	upcomingRange?: { from: Date; to: Date };
}) => {
	const selectedProgramId = normalizeOptionalFilter(query.programId);
	const filteredProgramIds = selectedProgramId
		? programIds.filter((programId) => programId === selectedProgramId)
		: programIds;
	const search = query.search.trim();
	const baseWhere: Prisma.SurveyWhereInput = {
		...(recipientId ? { recipientId } : {}),
		recipient: { programId: { in: filteredProgramIds } },
		...(upcomingRange
			? {
					status: { not: SurveyStatus.completed },
					dueAt: { gte: upcomingRange.from, lte: upcomingRange.to },
				}
			: {}),
	};
	const where: Prisma.SurveyWhereInput = search
		? {
				AND: [
					baseWhere,
					{
						OR: [
							{ id: { contains: search, mode: 'insensitive' } },
							{ name: { contains: search, mode: 'insensitive' } },
							{ recipient: { contact: { firstName: { contains: search, mode: 'insensitive' } } } },
							{ recipient: { contact: { lastName: { contains: search, mode: 'insensitive' } } } },
							{ recipient: { program: { name: { contains: search, mode: 'insensitive' } } } },
						],
					},
				],
			}
		: baseWhere;

	const [surveys, totalCount] = await Promise.all([
		prisma.survey.findMany({
			where,
			select: {
				id: true,
				name: true,
				questionnaire: true,
				status: true,
				language: true,
				dueAt: true,
				completedAt: true,
				createdAt: true,
				accessEmail: true,
				accessPw: true,
				recipient: {
					select: {
						id: true,
						contact: { select: { firstName: true, lastName: true } },
						program: { select: { id: true, name: true } },
					},
				},
			},
			orderBy: buildSurveyOrderBy(query),
			skip: (query.page - 1) * query.pageSize,
			take: query.pageSize,
		}),
		prisma.survey.count({ where }),
	]);

	return { surveys, totalCount };
};

export const findSurveyById = async (surveyId: string) =>
	prisma.survey.findUnique({
		where: { id: surveyId },
		select: {
			id: true,
			name: true,
			questionnaire: true,
			language: true,
			dueAt: true,
			completedAt: true,
			status: true,
			data: true,
			accessEmail: true,
			accessPw: true,
			recipientId: true,
			surveyScheduleId: true,
			createdAt: true,
			updatedAt: true,
			recipient: {
				select: {
					program: { select: { id: true } },
				},
			},
		},
	});

export const findSurveyByRecipientId = async (recipientId: string) =>
	prisma.survey.findMany({
		where: { recipientId },
		select: {
			id: true,
			name: true,
			questionnaire: true,
			language: true,
			dueAt: true,
			completedAt: true,
			status: true,
			data: true,
			accessEmail: true,
			accessPw: true,
			recipientId: true,
			surveyScheduleId: true,
			createdAt: true,
			updatedAt: true,
		},
		orderBy: [{ dueAt: 'desc' }, { createdAt: 'desc' }],
	});

export const countSurveysByAccessEmail = async (email: string) =>
	prisma.survey.count({ where: { accessEmail: { equals: email, mode: 'insensitive' } } });

export const findSurveyByAccessEmail = async (accessEmail: string) =>
	prisma.survey.findUnique({
		where: { accessEmail },
		select: {
			id: true,
			name: true,
			questionnaire: true,
			language: true,
			dueAt: true,
			completedAt: true,
			status: true,
			data: true,
			accessEmail: true,
			accessPw: true,
			recipientId: true,
			surveyScheduleId: true,
			createdAt: true,
			updatedAt: true,
		},
	});

export const findSurveyByIdAndRecipient = async (surveyId: string, recipientId: string) =>
	prisma.survey.findUnique({
		where: { id: surveyId, recipientId },
		select: {
			id: true,
			name: true,
			questionnaire: true,
			status: true,
			data: true,
			language: true,
			recipient: {
				select: {
					contact: {
						select: {
							firstName: true,
							lastName: true,
						},
					},
				},
			},
		},
	});

export const findSurveySchedulesByProgramIds = async (programIds: string[]) =>
	prisma.surveySchedule.findMany({
		where: { programId: { in: programIds } },
		select: {
			id: true,
			name: true,
			questionnaire: true,
			dueInMonthsAfterStart: true,
			programId: true,
			createdAt: true,
			updatedAt: true,
		},
		orderBy: { dueInMonthsAfterStart: 'asc' },
	});

export const findExistingSurveyIdentities = async (recipientIds: string[]) =>
	prisma.survey.findMany({
		where: { recipientId: { in: recipientIds } },
		select: {
			recipientId: true,
			name: true,
			accessEmail: true,
		},
	});

export const findOutstandingSurveysForRecipient = async (recipientId: string) =>
	prisma.survey.findMany({
		// Missed and in-progress surveys keep their history and answers
		where: { recipientId, status: { in: [SurveyStatus.new, SurveyStatus.scheduled, SurveyStatus.sent] } },
		select: { id: true, accessEmail: true },
	});

export const findSurveyIdsByProgramSchedules = async (programId: string) =>
	prisma.survey.findMany({ where: { surveySchedule: { programId } }, select: { id: true } });

export const findSurveyByRecipientAndName = async (recipientId: string, name: string) =>
	prisma.survey.findUnique({
		where: { recipientId_name: { recipientId, name } },
		select: { id: true },
	});

export const findCompletedSurveyImpactSource = async (query: SurveyImpactQuery, scope?: SurveyImpactQuery) =>
	prisma.survey.findMany({
		where: buildScopedImpactWhere(query, scope),
		select: {
			data: true,
			questionnaire: true,
			recipientId: true,
			recipient: {
				select: {
					programId: true,
					program: {
						select: {
							country: {
								select: {
									isoCode: true,
								},
							},
						},
					},
				},
			},
		},
		orderBy: [{ completedAt: 'desc' }, { createdAt: 'desc' }],
	});

export const findSurveyImpactFilterSource = async (scope: SurveyImpactQuery = {}) =>
	prisma.survey.findMany({
		where: buildImpactWhere(scope),
		select: {
			questionnaire: true,
			recipient: {
				select: {
					localPartner: {
						select: {
							focuses: {
								select: {
									focus: {
										select: {
											id: true,
											slug: true,
										},
									},
								},
							},
						},
					},
					program: {
						select: {
							id: true,
							name: true,
							country: {
								select: {
									isoCode: true,
								},
							},
						},
					},
				},
			},
		},
	});

export const findSurveyImpactStudySource = async (query: SurveyImpactQuery, scope?: SurveyImpactQuery) =>
	prisma.survey.findMany({
		where: buildScopedImpactWhere(query, scope),
		select: {
			completedAt: true,
			recipientId: true,
			recipient: {
				select: {
					contact: {
						select: {
							gender: true,
							dateOfBirth: true,
						},
					},
					program: {
						select: {
							country: {
								select: {
									isoCode: true,
								},
							},
						},
					},
				},
			},
		},
		orderBy: [{ completedAt: 'desc' }, { createdAt: 'desc' }],
	});

const normalizeOptionalFilter = (value: string | undefined): string | undefined => {
	const normalized = value?.trim();
	if (!normalized) {
		return undefined;
	}

	return normalized;
};

const buildSurveyOrderBy = (query: SurveyTableQuery): Prisma.SurveyOrderByWithRelationInput[] => {
	const direction: Prisma.SortOrder = query.sortDirection === 'asc' ? 'asc' : 'desc';
	const sortBy = toSortKey(query.sortBy, [
		'id',
		'name',
		'recipientName',
		'programName',
		'questionnaire',
		'language',
		'status',
		'dueAt',
		'completedAt',
		'createdAt',
	] as const);

	switch (sortBy) {
		case 'id':
			return [{ id: direction }];
		case 'name':
			return [{ name: direction }];
		case 'recipientName':
			return [{ recipient: { contact: { firstName: direction } } }, { recipient: { contact: { lastName: direction } } }];
		case 'programName':
			return [{ recipient: { program: { name: direction } } }];
		case 'questionnaire':
			return [{ questionnaire: direction }];
		case 'language':
			return [{ language: direction }];
		case 'status':
			return [{ status: direction }];
		case 'dueAt':
			return [{ dueAt: direction }];
		case 'completedAt':
			return [{ completedAt: direction }];
		case 'createdAt':
			return [{ createdAt: direction }];
		default:
			return [{ dueAt: 'desc' }];
	}
};

const buildImpactWhere = (query: SurveyImpactQuery): Prisma.SurveyWhereInput => {
	const contactWhere: Prisma.ContactWhereInput = {
		...(query.recipientGenders && query.recipientGenders.length > 0 ? { gender: { in: query.recipientGenders } } : {}),
		...(query.recipientBirthDateRanges && query.recipientBirthDateRanges.length > 0
			? { OR: query.recipientBirthDateRanges.map((range) => ({ dateOfBirth: range })) }
			: {}),
	};
	const focusWhere: Prisma.LocalPartnerFocusWhereInput = {
		...(query.focusIds?.length ? { focusId: { in: query.focusIds } } : {}),
		...(query.focusSlugs?.length ? { focus: { slug: { in: query.focusSlugs } } } : {}),
	};
	const programWhere: Prisma.ProgramWhereInput = {
		...(query.programSlugs?.length ? { slug: { in: query.programSlugs } } : {}),
		...(query.countryIsoCodes?.length ? { country: { isoCode: { in: query.countryIsoCodes } } } : {}),
	};
	const recipientWhere: Prisma.RecipientWhereInput = {
		...(Object.keys(focusWhere).length > 0 ? { localPartner: { focuses: { some: focusWhere } } } : {}),
		...(query.programIds?.length ? { programId: { in: query.programIds } } : {}),
		...(Object.keys(programWhere).length > 0 ? { program: programWhere } : {}),
		...(Object.keys(contactWhere).length > 0 ? { contact: contactWhere } : {}),
	};

	return {
		status: SurveyStatus.completed,
		...(query.questionnaires?.length ? { questionnaire: { in: query.questionnaires } } : {}),
		...(query.language ? { language: query.language } : {}),
		...(Object.keys(recipientWhere).length > 0 ? { recipient: recipientWhere } : {}),
	};
};

// Two conditions instead of one merged query: a filter outside the scope then matches nothing instead of widening it
const buildScopedImpactWhere = (query: SurveyImpactQuery, scope?: SurveyImpactQuery): Prisma.SurveyWhereInput =>
	scope ? { AND: [buildImpactWhere(scope), buildImpactWhere(query)] } : buildImpactWhere(query);
