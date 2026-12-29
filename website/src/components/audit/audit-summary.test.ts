import type { AuditTableViewRow } from '@/modules/audit/audit.types';
import { getAuditActorName, getAuditChangeItems, getAuditEntityName } from './audit-summary';

const row: AuditTableViewRow = {
	id: 'event-1',
	createdAt: new Date('2026-10-01T00:00:00.000Z'),
	entityType: 'recipient',
	entityId: 'recipient-1',
	entityName: 'Ada Lovelace',
	action: 'update',
	actorType: 'recipient',
	actorName: null,
	source: 'mobile-app',
	changes: [],
};

describe('getAuditEntityName', () => {
	test('shows the stored name and falls back to the entity id', () => {
		expect(getAuditEntityName(row)).toBe('Ada Lovelace');
		expect(getAuditEntityName({ ...row, entityName: null })).toBe('recipient-1');
	});
});

describe('getAuditActorName', () => {
	test('names the entity itself for self-updates without actor name', () => {
		expect(getAuditActorName(row)).toBe('Ada Lovelace');
		expect(getAuditActorName({ ...row, actorType: 'user', actorName: 'Max Operator' })).toBe('Max Operator');
	});
});

describe('getAuditChangeItems', () => {
	const labels = {
		interruptedAt: 'Localized date label',
		interruptionComment: 'Localized comment label',
		accountMappings: 'Localized linked accounts label',
	};

	test('uses translated labels for interruption fields', () => {
		const items = getAuditChangeItems(
			{
				...row,
				action: 'update',
				changes: [
					{ path: 'interruptedAt', old: null, new: '2026-10-01T00:00:00.000Z' },
					{ path: 'interruptionComment', old: null, new: 'Moved away' },
				],
			},
			labels,
		);

		expect(items.map(({ label }) => label)).toEqual(['Localized date label', 'Localized comment label']);
	});

	test('uses translated label for local partner accountMappings', () => {
		const items = getAuditChangeItems(
			{
				...row,
				entityType: 'local-partner',
				action: 'update',
				changes: [{ path: 'accountMappings', old: [], new: [{ accountId: 'acc-1' }] }],
			},
			labels,
		);

		expect(items.map(({ label }) => label)).toEqual(['Localized linked accounts label']);
	});
});
