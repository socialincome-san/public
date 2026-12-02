import { applyBorderRule, type DenseCell, findCommunity, findCountry, sampleWorldGrid } from './selection-funnel-dots';

const square = (minLon: number, minLat: number, maxLon: number, maxLat: number) =>
	[
		[
			[minLon, minLat],
			[maxLon, minLat],
			[maxLon, maxLat],
			[minLon, maxLat],
			[minLon, minLat],
		],
	] as const;

const cell = (row: number, col: number, country: string | null): DenseCell => ({
	row,
	col,
	lat: row,
	lon: col,
	country,
});

describe('applyBorderRule', () => {
	// Sierra Leone in columns 0 to 2, Liberia in columns 3 to 5, Guinea above both
	const cells = [0, 1, 2].flatMap((row) =>
		[0, 1, 2, 3, 4, 5].map((col) => cell(row, col, row === 2 ? 'GN' : col < 3 ? 'SL' : 'LR')),
	);
	const result = applyBorderRule(cells, new Set(['SL', 'LR', 'GH']));
	const countryAt = (row: number, col: number) => result.find((item) => item.row === row && item.col === col)?.country;

	it('leaves the dots on both sides of a border between two of the countries without a country', () => {
		expect([countryAt(0, 2), countryAt(0, 3), countryAt(1, 2), countryAt(1, 3)]).toEqual([null, null, null, null]);
	});

	it('keeps the dots away from that border', () => {
		expect([countryAt(0, 1), countryAt(1, 4)]).toEqual(['SL', 'LR']);
	});

	it('keeps dots next to a country outside the set, and drops that country itself', () => {
		expect(countryAt(1, 0)).toBe('SL');
		expect(countryAt(2, 0)).toBeNull();
	});

	it('checks diagonal neighbours too', () => {
		const diagonal = applyBorderRule([cell(0, 0, 'SL'), cell(1, 1, 'LR')], new Set(['SL', 'LR']));
		expect(diagonal.map((item) => item.country)).toEqual([null, null]);
	});
});

describe('findCountry', () => {
	const countries = [
		{ code: 'AA', inAfrica: true, povertyRegion: 0, polygons: [square(0, 0, 10, 10)], bbox: [0, 0, 10, 10] as const },
		{
			code: 'BB',
			inAfrica: false,
			povertyRegion: 0,
			polygons: [[...square(20, 0, 30, 10), ...square(24, 4, 26, 6)]],
			bbox: [20, 0, 30, 10] as const,
		},
	];

	it('finds the country a point lies in', () => {
		expect(findCountry(countries, 5, 5)?.code).toBe('AA');
		expect(findCountry(countries, 15, 5)).toBeUndefined();
	});

	it('leaves out holes', () => {
		expect(findCountry(countries, 22, 2)?.code).toBe('BB');
		expect(findCountry(countries, 25, 5)).toBeUndefined();
	});
});

describe('sampleWorldGrid', () => {
	it('puts fewer points on rows closer to the poles', () => {
		const points = sampleWorldGrid(2.5, 0, 60);
		const countAt = (lat: number) => points.filter((point) => point.lat === lat).length;
		expect(countAt(0)).toBe(144);
		expect(countAt(60)).toBe(72);
	});
});

describe('findCommunity', () => {
	const centers = [
		{ country: 'SL', lat: 0, lon: 0 },
		{ country: 'SL', lat: 0, lon: 0.5 },
		{ country: 'LR', lat: 0, lon: 0.2 },
	];

	it('picks the nearest community of the same country within the radius', () => {
		expect(findCommunity({ ...cell(0, 0, 'SL'), lon: 0.3 }, centers, 0.42)).toBe(2);
		expect(findCommunity({ ...cell(0, 0, 'LR'), lon: 0.1 }, centers, 0.42)).toBe(3);
		expect(findCommunity({ ...cell(0, 0, 'SL'), lat: 1 }, centers, 0.42)).toBe(0);
	});
});
