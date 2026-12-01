import {
	assignPrograms,
	getPoolOffset,
	getProgramRow,
	getSeatOffset,
	isMiddleColumn,
	pickWinners,
	PROGRAM_COLUMNS,
} from './selection-funnel-layout';

describe('getPoolOffset', () => {
	it('keeps every point inside the radius, the last one close to the edge', () => {
		const count = 60;
		const distances = Array.from({ length: count }, (_, index) => {
			const { x, y } = getPoolOffset(index, count, 100);

			return Math.hypot(x, y);
		});
		expect(Math.max(...distances)).toBeLessThanOrEqual(100);
		expect(distances[count - 1]).toBeGreaterThan(95);
		expect(distances[0]).toBeLessThan(10);
	});

	it('turns each point by the golden angle', () => {
		const first = getPoolOffset(1, 10, 100);
		expect(Math.atan2(first.y, first.x)).toBeCloseTo(2.39996);
	});
});

describe('getProgramRow', () => {
	it('spreads 12 wallets over the width, with one more cut off beyond each edge', () => {
		const row = getProgramRow({ width: 1200, height: 675 });
		expect(row.wallets).toHaveLength(PROGRAM_COLUMNS + 2);
		expect(row.wallets[0].x).toBeLessThan(0);
		expect(row.wallets.at(-1)?.x).toBeGreaterThan(1200);
		expect(row.wallets.filter(({ x }) => x > 0 && x < 1200)).toHaveLength(PROGRAM_COLUMNS);
		expect(row.y).toBeCloseTo(587.25);
		expect(row.width).toBeCloseTo(80);
		expect(row.height).toBeCloseTo(52);
	});

	it('keeps the wallets low enough on wide, short canvases', () => {
		expect(getProgramRow({ width: 1200, height: 300 }).width).toBeCloseTo(60);
	});
});

describe('pickWinners', () => {
	it('picks distinct people from the pool', () => {
		const winners = pickWinners(56, 10, 7);
		expect(new Set(winners).size).toBe(10);
		expect(winners.every((index) => index >= 0 && index < 56)).toBe(true);
	});

	it('picks everyone in a pool smaller than the draw', () => {
		expect(pickWinners(4, 10, 7).sort()).toEqual([0, 1, 2, 3]);
	});

	it('picks the same people for the same seed', () => {
		expect(pickWinners(56, 10, 42)).toEqual(pickWinners(56, 10, 42));
		expect(pickWinners(56, 10, 42)).not.toEqual(pickWinners(56, 10, 43));
	});
});

describe('assignPrograms', () => {
	it('never sends anyone to the outer, fading circles', () => {
		for (let seed = 0; seed < 200; seed++) {
			expect(assignPrograms(10, seed).every(isMiddleColumn)).toBe(true);
		}
	});

	it('uses every middle circle over many draws', () => {
		const used = new Set(Array.from({ length: 50 }, (_, seed) => assignPrograms(10, seed)).flat());
		expect([...used].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
	});

	it('is the same for the same seed', () => {
		expect(assignPrograms(10, 3)).toEqual(assignPrograms(10, 3));
	});
});

describe('getSeatOffset', () => {
	it('centres one person on the pocket', () => {
		expect(getSeatOffset(0, 1, 100)).toEqual({ x: 0, y: 10 });
	});

	it('puts several side by side, centred, four to a line', () => {
		expect([0, 1, 2].map((seat) => getSeatOffset(seat, 3, 100).x)).toEqual([-20, 0, 20]);
		const fifth = getSeatOffset(4, 5, 100);
		expect(fifth.x).toBe(0);
		expect(fifth.y).toBeGreaterThan(getSeatOffset(0, 5, 100).y);
	});
});
