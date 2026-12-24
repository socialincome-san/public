import { WORLD_MAP_AFRICA } from './geometry/africa';
import { WORLD_MAP_NORTH_AMERICA } from './geometry/north-america';
import { WORLD_MAP_SOUTH_AMERICA } from './geometry/south-america';
import { WORLD_MAP_WORLD } from './geometry/world';
import { projectWorldMapPoint } from './world-map-geometry';
import {
	fitWorldMapFrame,
	groupWorldMapAnchors,
	isInWorldMapFrame,
	placeWorldMapPills,
	widenWorldMapFrame,
} from './world-map-layout';

describe('groupWorldMapAnchors', () => {
	const entry = (id: string) => ({ id });

	it('gathers entries of the same country into one group', () => {
		const groups = groupWorldMapAnchors(
			[
				{ x: 10, y: 10, countryCode: 'ch', entry: entry('a') },
				{ x: 10, y: 10, countryCode: 'ch', entry: entry('b') },
				{ x: 500, y: 300, countryCode: 'sl', entry: entry('c') },
			],
			30,
		);

		expect(groups).toHaveLength(2);
		expect(groups[0]).toMatchObject({ id: 'country-ch', countryCode: 'ch' });
		expect(groups[0]?.entries.map(({ id }) => id)).toEqual(['a', 'b']);
	});

	it('merges nearby coordinate entries and keeps far ones apart', () => {
		const groups = groupWorldMapAnchors(
			[
				{ x: 100, y: 100, entry: entry('a') },
				{ x: 110, y: 105, entry: entry('b') },
				{ x: 400, y: 100, entry: entry('c') },
			],
			30,
		);

		expect(groups.map((group) => group.entries.length)).toEqual([2, 1]);
	});

	it('does not absorb coordinate entries into a country group', () => {
		const groups = groupWorldMapAnchors(
			[
				{ x: 100, y: 100, countryCode: 'ch', entry: entry('a') },
				{ x: 105, y: 100, entry: entry('b') },
			],
			30,
		);

		expect(groups).toHaveLength(2);
	});

	it('is deterministic whatever the input order', () => {
		const anchors = [
			{ x: 110, y: 105, entry: entry('b') },
			{ x: 100, y: 100, entry: entry('a') },
			{ x: 400, y: 100, entry: entry('c') },
		];
		const forward = groupWorldMapAnchors(anchors, 30);
		const backward = groupWorldMapAnchors([...anchors].reverse(), 30);

		expect(forward).toEqual(backward);
	});
});

describe('fitWorldMapFrame', () => {
	const base = { x: 0, y: 0, width: 1000, height: 500 };

	it('falls back to the base frame without points', () => {
		expect(fitWorldMapFrame(base, [])).toEqual(base);
	});

	it('never zooms in further than the minimum share of the frame', () => {
		const frame = fitWorldMapFrame(base, [
			{ x: 500, y: 250 },
			{ x: 505, y: 252 },
		]);

		expect(frame.width).toBeGreaterThanOrEqual(220);
		expect(frame.x).toBeGreaterThanOrEqual(base.x);
		expect(frame.x + frame.width).toBeLessThanOrEqual(base.x + base.width + 0.1);
	});

	it('covers all the points with padding', () => {
		const frame = fitWorldMapFrame(base, [
			{ x: 100, y: 100 },
			{ x: 800, y: 400 },
		]);

		expect(frame.x).toBeLessThan(100);
		expect(frame.x + frame.width).toBeGreaterThan(800);
		expect(frame.y).toBeLessThan(100);
		expect(frame.y + frame.height).toBeGreaterThan(400);
	});
});

describe('widenWorldMapFrame', () => {
	const base = { x: 0, y: 0, width: 1000, height: 500 };

	it('leaves the frame alone for points inside it or far outside', () => {
		expect(
			widenWorldMapFrame(base, [
				{ x: 500, y: 250 },
				{ x: 1500, y: 250 },
			]),
		).toEqual(base);
	});

	it('ignores points above or below the frame', () => {
		expect(widenWorldMapFrame(base, [{ x: 1020, y: -400 }])).toEqual(base);
	});

	it('keeps Réunion on the africa map, also when the view is fitted to the entries', () => {
		const frame = WORLD_MAP_AFRICA.frames.africa;
		const reunion = WORLD_MAP_AFRICA.shapes.find(({ code }) => code === 're');
		if (!frame || !reunion) {
			throw new Error('The africa geometry has no frame or no shape for Réunion');
		}
		const widened = widenWorldMapFrame(frame, [reunion]);

		expect(isInWorldMapFrame(widened, reunion)).toBe(true);
		expect(isInWorldMapFrame(fitWorldMapFrame(widened, [reunion]), reunion)).toBe(true);
	});
});

describe('placeWorldMapPills', () => {
	const container = { width: 800, height: 600 };

	it('keeps pills from overlapping', () => {
		const placements = placeWorldMapPills(
			Array.from({ length: 4 }, () => ({ x: 400, y: 300, width: 120, height: 28 })),
			container,
		);
		const rects = placements.flatMap(({ rect }) => (rect ? [rect] : []));

		expect(rects.length).toBeGreaterThanOrEqual(3);
		for (const [index, a] of rects.entries()) {
			for (const b of rects.slice(index + 1)) {
				const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
				expect(apart).toBe(true);
			}
		}
	});

	it('keeps pills inside the container sideways', () => {
		const [placement] = placeWorldMapPills([{ x: 0, y: 300, width: 120, height: 28 }], container);

		expect(placement?.rect?.x).toBeGreaterThanOrEqual(0);
	});
});

describe('projectWorldMapPoint', () => {
	it('projects Freetown into Sierra Leone on the world map', () => {
		const shape = WORLD_MAP_WORLD.shapes.find(({ code }) => code === 'sl');
		const point = projectWorldMapPoint(WORLD_MAP_WORLD, -13.23, 8.48);

		expect(shape).toBeDefined();
		expect(point).not.toBeNull();
		if (!shape || !point) {
			return;
		}
		expect(Math.hypot(point.x - shape.x, point.y - shape.y)).toBeLessThan(10);
	});
});

describe('overseas territories', () => {
	it.each([
		['north america', WORLD_MAP_NORTH_AMERICA],
		['south america', WORLD_MAP_SOUTH_AMERICA],
	])('carry their own codes on the %s map', (_, geometry) => {
		const codes = geometry.shapes.map(({ code }) => code);

		expect(codes).toEqual(expect.arrayContaining(['bq', 'gf', 'gp', 'mq']));
		expect(codes).not.toContain('fr');
		expect(codes).not.toContain('nl');
	});
});
