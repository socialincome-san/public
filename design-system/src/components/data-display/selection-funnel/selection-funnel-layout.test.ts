import { getBarWidths, getPoolOffset, pickWinners } from './selection-funnel-layout';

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

describe('getBarWidths', () => {
	const widths = getBarWidths([8_300_000_000, 810_000_000, 580_000_000, 20_000_000, 2000, 1200, 600]);

	it('gives the smallest step 66px and grows the next ones in proportion', () => {
		expect(widths.slice(4)).toEqual(['220px', '132px', '66px']);
	});

	it('spreads the large steps over the width that is left, the largest across all of it', () => {
		expect(widths.slice(0, 4)).toEqual([
			'calc(220px + (100% - 220px) * 1.000)',
			'calc(220px + (100% - 220px) * 0.847)',
			'calc(220px + (100% - 220px) * 0.825)',
			'calc(220px + (100% - 220px) * 0.604)',
		]);
	});

	it('keeps every bar at 66px when all steps are the same', () => {
		expect(getBarWidths([600, 600])).toEqual(['66px', '66px']);
	});
});
