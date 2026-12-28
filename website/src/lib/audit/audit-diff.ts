import type { AuditChange, JsonValue } from './audit-types';

type Leaf = { keys: string[]; value: JsonValue };
type KeyedChange = { keys: string[]; old: JsonValue; new: JsonValue };

/** `parents` holds every object with a set field below it. Both maps are keyed by `toId`. */
type Snapshot = { leaves: Map<string, Leaf>; parents: Set<string> };

/** Field changes between two audit snapshots, as dot paths such as `contact.phone.number`. */
export const diffSnapshots = (before: JsonValue, after: JsonValue): AuditChange[] =>
	diffLeaves(before, after).map(({ keys, ...change }) => ({ path: keys.join('.'), ...change }));

/** Paths of the changed fields with their parents, so `data` also finds a change of `data.answer`. */
export const getChangedPaths = (before: JsonValue, after: JsonValue): string[] => [
	...new Set(diffLeaves(before, after).flatMap(({ keys }) => keys.map((_key, index) => keys.slice(0, index + 1).join('.')))),
];

/** Compares by key list, so the key `q.x` is a different field than `x` inside `q`. */
const diffLeaves = (before: JsonValue, after: JsonValue): KeyedChange[] => {
	const previous = flatten(before);
	const next = flatten(after);

	return [...new Map([...previous.leaves, ...next.leaves])].flatMap(([id, { keys }]) => {
		const old = getLeaf(previous, next, id);
		const value = getLeaf(next, previous, id);

		return JSON.stringify(old) === JSON.stringify(value) ? [] : [{ keys, old, new: value }];
	});
};

/** An empty object that gained or lost fields is described by those fields, so it is no change of its own. */
const getLeaf = (snapshot: Snapshot, other: Snapshot, id: string): JsonValue => {
	const value = snapshot.leaves.get(id)?.value ?? null;

	return isObject(value) && other.parents.has(id) ? null : value;
};

const isObject = (value: JsonValue) => value !== null && typeof value === 'object' && !Array.isArray(value);

const toId = (keys: string[]) => JSON.stringify(keys);

const flatten = (value: JsonValue): Snapshot => {
	const snapshot: Snapshot = { leaves: new Map(), parents: new Set() };
	collect(value, [], snapshot);

	return snapshot;
};

/** Leaves are scalars, arrays and empty objects. Returns whether a field is set at or below `value`. */
const collect = (value: JsonValue, keys: string[], snapshot: Snapshot): boolean => {
	if (value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0) {
		const isSet = Object.entries(value)
			.map(([key, child]) => collect(child ?? null, [...keys, key], snapshot))
			.some(Boolean);
		if (isSet) {
			snapshot.parents.add(toId(keys));
		}

		return isSet;
	}
	if (keys.length > 0) {
		snapshot.leaves.set(toId(keys), { keys, value });
	}

	return value !== null;
};
