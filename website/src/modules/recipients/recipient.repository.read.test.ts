import type { Prisma } from '@/generated/prisma/client';

const mockFindMany = jest.fn<Promise<unknown[]>, [Prisma.RecipientFindManyArgs]>();
const mockCount = jest.fn<Promise<number>, [Prisma.RecipientCountArgs]>();

jest.mock('@/lib/database/prisma', () => ({
	prisma: {
		recipient: {
			findMany: mockFindMany,
			count: mockCount,
		},
	},
}));

import {
	findLocalPartnerRecipientTableSource,
	findRecipientTableSource,
	findSurveyRecipients,
	findUpcomingOnboardingRecipientTableSource,
} from './recipient.repository.read';

const expectedWhere = (search: string, phoneSearch?: string): Prisma.RecipientWhereInput => ({
	AND: [
		{ programId: { in: ['program-1'] } },
		{
			OR: [
				{ id: { contains: search, mode: 'insensitive' } },
				{ contact: { is: { firstName: { contains: search, mode: 'insensitive' } } } },
				{ contact: { is: { lastName: { contains: search, mode: 'insensitive' } } } },
				{ paymentInformation: { is: { code: { contains: search, mode: 'insensitive' } } } },
				{ localPartner: { is: { name: { contains: search, mode: 'insensitive' } } } },
				{ program: { is: { name: { contains: search, mode: 'insensitive' } } } },
				...(phoneSearch
					? [
							{ contact: { is: { phone: { is: { number: { contains: phoneSearch } } } } } },
							{ paymentInformation: { is: { phone: { is: { number: { contains: phoneSearch } } } } } },
						]
					: []),
			],
		},
	],
});

describe('recipient table phone search', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockFindMany.mockResolvedValue([]);
		mockCount.mockResolvedValue(0);
	});

	const search = async (searchInput: string, canSearchPrivateFields = true) => {
		await findRecipientTableSource({
			programIds: ['program-1'],
			localPartnerId: undefined,
			query: { page: 1, pageSize: 10, search: searchInput },
			canSearchPrivateFields,
			canSortByGender: true,
			paginate: true,
		});

		return mockFindMany.mock.calls[0]?.[0].where;
	};

	test.each([
		[true, [{ contact: { gender: 'asc' } }]],
		[false, [{ createdAt: 'desc' }]],
	])('sorts by gender only when allowed (%s)', async (canSortByGender, orderBy) => {
		await findRecipientTableSource({
			programIds: ['program-1'],
			localPartnerId: undefined,
			query: { page: 1, pageSize: 10, search: '', sortBy: 'gender', sortDirection: 'asc' },
			canSearchPrivateFields: true,
			canSortByGender,
			paginate: true,
		});

		expect(mockFindMany.mock.calls[0]?.[0].orderBy).toEqual(orderBy);
	});

	test('normalizes a formatted international phone number before partial matching', async () => {
		const where = await search('+232 798 184 28');

		expect(where).toEqual(expectedWhere('+232 798 184 28', '23279818428'));
	});

	test('supports searching by a phone number suffix', async () => {
		const where = await search('8428');

		expect(where).toEqual(expectedWhere('8428', '8428'));
	});

	test('does not search names, payment codes or phone numbers without operator access', async () => {
		const where = await search('8428', false);

		expect(where).toEqual({
			AND: [
				{ programId: { in: ['program-1'] } },
				{
					OR: [
						{ id: { contains: '8428', mode: 'insensitive' } },
						{ localPartner: { is: { name: { contains: '8428', mode: 'insensitive' } } } },
						{ program: { is: { name: { contains: '8428', mode: 'insensitive' } } } },
					],
				},
			],
		});
	});

	test('does not interpret ordinary text as a phone number', async () => {
		const where = await search('Awa');

		expect(where).toEqual(expectedWhere('Awa'));
	});

	test('excludes interrupted recipients from survey generation', async () => {
		await findSurveyRecipients(['program-1'], new Date('2025-06-15T12:00:00.000Z'));

		expect(mockFindMany.mock.calls[0]?.[0].where).toHaveProperty('interruptedAt', null);
	});

	test('normalizes formatted phone numbers in local partner recipient search', async () => {
		await findLocalPartnerRecipientTableSource({
			localPartnerId: 'partner-1',
			query: { page: 1, pageSize: 10, search: '+232 798 184 28' },
			paginate: true,
		});

		expect(mockFindMany.mock.calls[0]?.[0].where).toEqual({
			AND: [
				{ localPartnerId: 'partner-1', programId: { not: null } },
				{
					OR: [
						{ id: { contains: '+232 798 184 28', mode: 'insensitive' } },
						{ contact: { is: { firstName: { contains: '+232 798 184 28', mode: 'insensitive' } } } },
						{ contact: { is: { lastName: { contains: '+232 798 184 28', mode: 'insensitive' } } } },
						{ paymentInformation: { is: { code: { contains: '+232 798 184 28', mode: 'insensitive' } } } },
						{ program: { is: { name: { contains: '+232 798 184 28', mode: 'insensitive' } } } },
						{ contact: { is: { phone: { is: { number: { contains: '23279818428' } } } } } },
						{ paymentInformation: { is: { phone: { is: { number: { contains: '23279818428' } } } } } },
					],
				},
			],
		});
	});

	test('normalizes formatted phone numbers in upcoming onboarding search', async () => {
		const startOfToday = new Date('2026-01-01T00:00:00.000Z');
		await findUpcomingOnboardingRecipientTableSource({
			programIds: ['program-1'],
			query: { page: 1, pageSize: 10, search: '232 798 184 28' },
			startOfToday,
		});

		expect(mockFindMany.mock.calls[0]?.[0].where).toEqual({
			AND: [
				{ programId: { in: ['program-1'] }, startDate: { not: null, gte: startOfToday } },
				{
					OR: [
						{ id: { contains: '232 798 184 28', mode: 'insensitive' } },
						{ contact: { is: { firstName: { contains: '232 798 184 28', mode: 'insensitive' } } } },
						{ contact: { is: { lastName: { contains: '232 798 184 28', mode: 'insensitive' } } } },
						{ program: { is: { name: { contains: '232 798 184 28', mode: 'insensitive' } } } },
						{ localPartner: { is: { name: { contains: '232 798 184 28', mode: 'insensitive' } } } },
						{ contact: { is: { phone: { is: { number: { contains: '23279818428' } } } } } },
						{ paymentInformation: { is: { phone: { is: { number: { contains: '23279818428' } } } } } },
					],
				},
			],
		});
	});
});
