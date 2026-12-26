import { diffSnapshots, getChangedPaths } from './audit-diff';

const snapshot = {
	successorName: null,
	startDate: '2026-01-01T00:00:00.000Z',
	contact: { lastName: 'Kamara', phone: { number: '+232111', hasWhatsApp: true }, address: null },
};

describe('diffSnapshots', () => {
	test('returns nothing for identical snapshots', () => {
		expect(diffSnapshots(snapshot, structuredClone(snapshot))).toEqual([]);
	});

	test('returns changed leaves as dot paths', () => {
		const next = { ...snapshot, successorName: 'Grace', contact: { ...snapshot.contact, lastName: 'Koroma' } };

		expect(diffSnapshots(snapshot, next)).toEqual([
			{ path: 'successorName', old: null, new: 'Grace' },
			{ path: 'contact.lastName', old: 'Kamara', new: 'Koroma' },
		]);
	});

	test('treats added and removed relations as null leaves', () => {
		const next = {
			...snapshot,
			contact: { ...snapshot.contact, phone: null, address: { city: 'Freetown' } },
		};

		expect(diffSnapshots(snapshot, next)).toEqual([
			{ path: 'contact.phone.number', old: '+232111', new: null },
			{ path: 'contact.phone.hasWhatsApp', old: true, new: null },
			{ path: 'contact.address.city', old: null, new: 'Freetown' },
		]);
	});

	test('returns added and removed empty objects', () => {
		expect(diffSnapshots({ data: {} }, { data: { q: {} } })).toEqual([{ path: 'data.q', old: null, new: {} }]);
		expect(diffSnapshots({ data: { q: {} } }, { data: {} })).toEqual([{ path: 'data.q', old: {}, new: null }]);
		expect(diffSnapshots({ data: null }, { data: {} })).toEqual([{ path: 'data', old: null, new: {} }]);
		expect(diffSnapshots({ data: {} }, { data: {} })).toEqual([]);
	});

	test('returns only the fields when an empty object is filled or emptied', () => {
		expect(diffSnapshots({ data: {} }, { data: { q: 'yes' } })).toEqual([{ path: 'data.q', old: null, new: 'yes' }]);
		expect(diffSnapshots({ data: { q: 'yes' } }, { data: {} })).toEqual([{ path: 'data.q', old: 'yes', new: null }]);
	});

	test('lists every set field on create and delete', () => {
		expect(diffSnapshots(null, { successorName: 'Grace', termsAccepted: false })).toEqual([
			{ path: 'successorName', old: null, new: 'Grace' },
			{ path: 'termsAccepted', old: null, new: false },
		]);
		expect(diffSnapshots({ successorName: 'Grace' }, null)).toEqual([{ path: 'successorName', old: 'Grace', new: null }]);
	});
});

describe('getChangedPaths', () => {
	test('includes the parent of an added empty object', () => {
		expect(getChangedPaths({ data: {} }, { data: { q: {} } })).toEqual(['data', 'data.q']);
	});

	test('lists changed fields with their parents once', () => {
		const next = { ...snapshot, contact: { ...snapshot.contact, lastName: 'Koroma', phone: null } };

		expect(getChangedPaths(snapshot, next)).toEqual([
			'contact',
			'contact.lastName',
			'contact.phone',
			'contact.phone.number',
			'contact.phone.hasWhatsApp',
		]);
	});
});
