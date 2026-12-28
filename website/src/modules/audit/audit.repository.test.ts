const mockFindMany = jest.fn();
const mockCount = jest.fn();

jest.mock('@/lib/database/prisma', () => ({
	prisma: { auditEvent: { findMany: mockFindMany, count: mockCount, fields: { entityType: 'entityType-field' } } },
}));

import { findAuditEventPage } from './audit.repository';

describe('findAuditEventPage', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockFindMany.mockResolvedValue([]);
		mockCount.mockResolvedValue(0);
	});

	test('finds every event of entities whose name matches the search', async () => {
		mockFindMany.mockResolvedValueOnce([{ entityType: 'recipient', entityId: 'recipient-1' }]);

		await findAuditEventPage({ entityType: 'recipient', search: 'ada', skip: 0, take: 10 });

		expect(mockFindMany).toHaveBeenNthCalledWith(1, {
			where: { entityType: 'recipient', entityName: { contains: 'ada', mode: 'insensitive' } },
			distinct: ['entityType', 'entityId'],
			select: { entityType: true, entityId: true },
		});
		expect(mockCount).toHaveBeenCalledWith({
			where: {
				entityType: 'recipient',
				action: { not: 'baseline' },
				AND: [],
				OR: [
					{ entityId: { contains: 'ada', mode: 'insensitive' } },
					{ actorName: { contains: 'ada', mode: 'insensitive' } },
					{ entityType: 'recipient', entityId: 'recipient-1' },
				],
			},
		});
	});

	test('skips the name lookup without a search', async () => {
		await findAuditEventPage({ search: '', skip: 0, take: 10 });

		expect(mockFindMany).toHaveBeenCalledTimes(1);
		expect(mockCount).toHaveBeenCalledWith({
			where: { entityType: undefined, action: { not: 'baseline' }, AND: [], OR: undefined },
		});
	});

	test('finds every event of recipients whose snapshot matches the recipient filters', async () => {
		mockFindMany.mockResolvedValueOnce([{ entityType: 'recipient', entityId: 'recipient-1' }]);

		await findAuditEventPage({
			search: '',
			paymentPhone: '+2322',
			contactPhone: '+2321',
			firstName: 'Ada',
			lastName: 'King',
			skip: 0,
			take: 10,
		});

		expect(mockFindMany).toHaveBeenNthCalledWith(1, {
			where: {
				entityType: 'recipient',
				AND: [
					{ snapshot: { path: ['paymentInformation', 'phone', 'number'], string_contains: '+2322', mode: 'insensitive' } },
					{ snapshot: { path: ['contact', 'phone', 'number'], string_contains: '+2321', mode: 'insensitive' } },
					{ snapshot: { path: ['contact', 'firstName'], string_contains: 'Ada', mode: 'insensitive' } },
					{ snapshot: { path: ['contact', 'lastName'], string_contains: 'King', mode: 'insensitive' } },
				],
			},
			distinct: ['entityType', 'entityId'],
			select: { entityType: true, entityId: true },
		});
		expect(mockCount).toHaveBeenCalledWith({
			where: {
				entityType: undefined,
				action: { not: 'baseline' },
				AND: [{ OR: [{ entityType: 'recipient', entityId: 'recipient-1' }] }],
				OR: undefined,
			},
		});
	});

	test('filters by changed fields and by the name shown as actor', async () => {
		await findAuditEventPage({ search: '', changedPaths: ['contact.lastName'], changedBy: 'max', skip: 0, take: 10 });

		const contains = { contains: 'max', mode: 'insensitive' };
		const isEntityItself = { actorType: { equals: 'entityType-field' } };
		expect(mockCount).toHaveBeenCalledWith({
			where: {
				action: { not: 'baseline' },
				changedPaths: { hasSome: ['contact.lastName'] },
				AND: [
					{
						OR: [
							{ actorName: contains },
							{ actorName: null, entityName: contains, ...isEntityItself },
							{ actorName: null, actorType: contains, NOT: isEntityItself },
						],
					},
				],
			},
		});
	});
});
