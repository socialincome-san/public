import type { AuditTableViewRow } from '@/modules/audit/audit.types';
import {
	getAuditActorName,
	getAuditChangeItems,
	getAuditEntityName,
	getAuditFieldOptions,
	getAuditFieldPaths,
} from './audit-summary';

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
			{ interruptedAt: 'Localized date label', interruptionComment: 'Localized comment label' },
		);

		expect(items.map(({ label }) => label)).toEqual(['Localized date label', 'Localized comment label']);
	});
});

describe('audit field filter', () => {
	test('offers each label once and only the fields of the chosen type', () => {
		const labels = getAuditFieldOptions().map(({ label }) => label);

		expect(labels).toContain('Payment phone');
		expect(new Set(labels).size).toBe(labels.length);
		expect(getAuditFieldOptions('focus').map(({ label }) => label)).toEqual(['Name', 'Slug']);
	});

	test('finds every path of a label and none outside the chosen type', () => {
		expect(getAuditFieldPaths('Phone')).toEqual(['contact.phone.number', 'phoneNumber']);
		expect(getAuditFieldPaths('Phone', 'payout')).toEqual(['phoneNumber']);
		expect(getAuditFieldPaths('Payment phone', 'payout')).toBeUndefined();
		expect(getAuditFieldPaths(undefined)).toBeUndefined();
	});
});
