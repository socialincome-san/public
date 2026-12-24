import { CountryCode, Gender, Profile } from '@/generated/prisma/enums';
import { now } from '@/lib/utils/now';

type CountQuery = {
	where: {
		programId: null;
		AND?: unknown[];
	};
};

const mockCount = jest.fn<Promise<number>, [CountQuery]>();
const mockRecipientFindMany = jest.fn<Promise<unknown[]>, [{ where: { AND?: { id?: { in: string[] } }[] } }]>();
const mockPartnerFindMany = jest.fn<Promise<{ id: string; name: string }[]>, [unknown]>();

jest.mock('@/lib/database/prisma', () => ({
	prisma: {
		recipient: {
			count: mockCount,
			findMany: mockRecipientFindMany,
		},
		localPartner: {
			findMany: mockPartnerFindMany,
		},
	},
}));

import { countCandidates, findPaginatedCandidates } from './candidate.repository.read';
import type { UnassignedCandidateFilter } from './candidate.types';

const countryFilter = {
	countryCode: CountryCode.SL,
	focusIds: [],
	profiles: [],
	localPartnerIds: [],
} satisfies UnassignedCandidateFilter;

const youthCutoff = () => {
	const currentDate = now();

	return new Date(currentDate.getFullYear() - 25, currentDate.getMonth(), currentDate.getDate());
};

describe('candidate pool filtering', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockCount.mockResolvedValue(0);
	});

	test('counts every unassigned candidate in the country when no filters are selected', async () => {
		await countCandidates(countryFilter);

		expect(mockCount).toHaveBeenCalledWith({
			where: {
				programId: null,
				AND: [
					{
						OR: [
							{ contact: { address: { country: CountryCode.SL } } },
							{
								AND: [
									{ OR: [{ contact: { address: null } }, { contact: { address: { country: null } } }] },
									{ localPartner: { contact: { address: { country: CountryCode.SL } } } },
								],
							},
						],
					},
				],
			},
		});
	});

	test('combines selected focuses with OR', async () => {
		await countCandidates({ ...countryFilter, focusIds: ['focus-health', 'focus-poverty'] });

		expect(mockCount.mock.calls[0]?.[0].where.AND).toEqual(
			expect.arrayContaining([
				{
					OR: [
						{ localPartner: { focuses: { some: { focusId: 'focus-health' } } } },
						{ localPartner: { focuses: { some: { focusId: 'focus-poverty' } } } },
					],
				},
			]),
		);
	});

	test('treats male and female as alternatives and youth as an additional predicate', async () => {
		await countCandidates({ ...countryFilter, profiles: [Profile.female, Profile.youth] });

		expect(mockCount.mock.calls[0]?.[0].where.AND).toEqual(
			expect.arrayContaining([
				{
					contact: {
						AND: [{ gender: Gender.female }, { dateOfBirth: { gte: youthCutoff() } }],
					},
				},
			]),
		);
	});

	test('treats male and female as alternatives of each other', async () => {
		await countCandidates({ ...countryFilter, profiles: [Profile.male, Profile.female] });

		expect(mockCount.mock.calls[0]?.[0].where.AND).toEqual(
			expect.arrayContaining([
				{
					contact: {
						OR: [{ gender: Gender.male }, { gender: Gender.female }],
					},
				},
			]),
		);
	});

	test('limits candidates to the selected local partners', async () => {
		await countCandidates({ ...countryFilter, localPartnerIds: ['partner-1', 'partner-2'] });

		expect(mockCount.mock.calls[0]?.[0].where.AND).toEqual(
			expect.arrayContaining([{ localPartnerId: { in: ['partner-1', 'partner-2'] } }]),
		);
	});

	test('combines focus, profile, and local partner filters', async () => {
		await countCandidates({
			countryCode: CountryCode.SL,
			focusIds: ['focus-health'],
			profiles: [Profile.male],
			localPartnerIds: ['partner-1'],
		});

		const andFilters = mockCount.mock.calls[0]?.[0].where.AND;
		expect(andFilters).toEqual(
			expect.arrayContaining([
				{ localPartnerId: { in: ['partner-1'] } },
				{ OR: [{ localPartner: { focuses: { some: { focusId: 'focus-health' } } } }] },
				{ contact: { gender: Gender.male } },
			]),
		);
		expect(andFilters).toHaveLength(4);
	});
});

describe('candidate table sorting', () => {
	test.each([
		['asc', 'desc'],
		['desc', 'asc'],
	] as const)('sorts days on the list %s by creation date %s', async (sortDirection, createdAt) => {
		mockCount.mockResolvedValue(0);
		mockRecipientFindMany.mockResolvedValue([]);

		await findPaginatedCandidates({
			query: { page: 1, pageSize: 10, search: '', sortBy: 'onListSince', sortDirection },
		});

		expect(mockRecipientFindMany).toHaveBeenCalledWith(expect.objectContaining({ orderBy: [{ createdAt }] }));
	});

	test.each([
		['asc', 'desc'],
		['desc', 'asc'],
	] as const)('sorts age %s by birth date %s', async (sortDirection, sort) => {
		mockCount.mockResolvedValue(0);
		mockRecipientFindMany.mockResolvedValue([]);

		await findPaginatedCandidates({
			query: { page: 1, pageSize: 10, search: '', sortBy: 'dateOfBirth', sortDirection },
		});

		expect(mockRecipientFindMany).toHaveBeenCalledWith(
			expect.objectContaining({ orderBy: [{ contact: { dateOfBirth: { sort, nulls: 'last' } } }] }),
		);
	});

	test.each([
		['asc', ['partner-gh', 'own-lr', 'partner-sl', 'none']],
		['desc', ['partner-sl', 'own-lr', 'partner-gh', 'none']],
	] as const)('sorts the displayed country %s across pages', async (sortDirection, expectedIds) => {
		const candidate = (id: string, own: CountryCode | null, partner: CountryCode | null) => ({
			id,
			contact: { address: own ? { country: own } : null },
			localPartner: { contact: { address: partner ? { country: partner } : null } },
		});
		const pool = [
			candidate('none', null, null),
			candidate('partner-sl', null, CountryCode.SL),
			candidate('own-lr', CountryCode.LR, CountryCode.SL),
			candidate('partner-gh', null, CountryCode.GH),
		];
		mockCount.mockResolvedValue(pool.length);
		mockRecipientFindMany.mockImplementation(({ where }) => {
			const ids = where.AND?.find(({ id }) => id)?.id?.in;

			return Promise.resolve(ids ? pool.filter(({ id }) => ids.includes(id)) : [...pool]);
		});
		const query = { pageSize: 2, search: '', sortBy: 'country', sortDirection };
		const firstPage = await findPaginatedCandidates({ query: { ...query, page: 1 } });
		const secondPage = await findPaginatedCandidates({ query: { ...query, page: 2 } });

		expect([...firstPage.candidates, ...secondPage.candidates].map(({ id }) => id)).toEqual(expectedIds);
		expect(firstPage.candidates).toHaveLength(2);
	});

	test('keeps the partner and candidate filter when loading the page sorted by country', async () => {
		mockCount.mockResolvedValue(0);
		mockRecipientFindMany.mockReset();
		mockRecipientFindMany.mockResolvedValue([]);

		await findPaginatedCandidates({
			query: { page: 1, pageSize: 10, search: '', sortBy: 'country', sortDirection: 'asc' },
			localPartnerId: 'partner-1',
		});

		expect(mockRecipientFindMany).toHaveBeenCalledWith(
			expect.objectContaining({ where: { AND: [{ programId: null, localPartnerId: 'partner-1' }, { id: { in: [] } }] } }),
		);
	});
});
