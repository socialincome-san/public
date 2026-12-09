import {
	CARD_SIZE,
	centeredScrollTop,
	currentPhotoInColumn,
	detailTrackOffset,
	detailWidth,
	freeCorner,
	hoverNudge,
	pileLayout,
	pileScale,
	scatterExtent,
	scatterLayout,
	scatterScale,
	stageMetrics,
	type CardTransform,
	type GalleryDevice,
} from './gallery-layout';

// A fixed sequence, so a failing layout can be reproduced
const sequence = (start = 0.137) => {
	let value = start;

	return () => {
		value = (value * 9301 + 0.49297) % 1;

		return value;
	};
};

const card = (x: number, y: number, rotate = 0, scale = 1): CardTransform => ({ x, y, rotate, scale });

describe('pileLayout', () => {
	test('is the same for the same seed', () => {
		expect(pileLayout('4711', 20)).toEqual(pileLayout('4711', 20));
	});

	test('differs between galleries', () => {
		expect(pileLayout('4711', 20)).not.toEqual(pileLayout('4712', 20));
	});

	test('lays the first photo almost straight on top', () => {
		expect(pileLayout('4711', 8)[0]).toEqual({ x: 2, y: 0, rotate: 2, scale: 1 });
	});

	test('stacks the other photos almost on top of the first one', () => {
		for (const seed of ['1', '2', 'gallery', '987654321']) {
			for (const { x, y, rotate, scale } of pileLayout(seed, 20, 'stacked').slice(1)) {
				expect(Math.abs(x)).toBeLessThanOrEqual(12);
				expect(Math.abs(y)).toBeLessThanOrEqual(12);
				expect(Math.abs(rotate)).toBeLessThanOrEqual(14);
				expect(scale).toBe(1);
			}
		}
	});

	test('spreads the other photos around the first one by default', () => {
		for (const seed of ['1', '2', 'gallery', '987654321']) {
			const others = pileLayout(seed, 20).slice(1);
			for (const { x, y, rotate, scale } of others) {
				expect(Math.hypot(x / 36, y / 24)).toBeGreaterThan(0.55);
				expect(Math.hypot(x / 36, y / 24)).toBeLessThan(1.05);
				expect(Math.abs(rotate)).toBeLessThanOrEqual(12);
				expect(scale).toBe(1);
			}
			// Photos peek out on every side of the first one
			expect(others.some(({ x }) => x > 12)).toBe(true);
			expect(others.some(({ x }) => x < -12)).toBe(true);
			expect(others.some(({ y }) => y > 8)).toBe(true);
			expect(others.some(({ y }) => y < -8)).toBe(true);
		}
	});

	test('keeps a spread photo inside a 320px screen', () => {
		const { width, height } = CARD_SIZE.mobile;
		for (const seed of ['1', '2', 'gallery', '987654321']) {
			for (const { x, rotate } of pileLayout(seed, 20)) {
				const angle = (Math.abs(rotate) * Math.PI) / 180;
				const reach = (width * Math.cos(angle) + height * Math.sin(angle)) / 2;
				expect(Math.abs(x) * pileScale('spread', 'mobile') + reach).toBeLessThanOrEqual(160);
			}
		}
	});

	test('returns one transform per photo', () => {
		expect(pileLayout('4711', 0)).toEqual([]);
		expect(pileLayout('4711', 3)).toHaveLength(3);
	});
});

describe('scatterScale', () => {
	test.each([
		[3, 'desktop', 1],
		[8, 'desktop', 1],
		[9, 'desktop', 0.89],
		[10, 'desktop', 0.78],
		[20, 'desktop', 0.78],
		[7, 'mobile', 1],
		[8, 'mobile', 0.9],
		[9, 'mobile', 0.81],
		[10, 'mobile', 0.72],
		[20, 'mobile', 0.72],
	] as const)('%i photos on %s are scaled to %f', (n, device, scale) => {
		expect(scatterScale(n, device)).toBeCloseTo(scale);
	});
});

describe('scatterLayout', () => {
	const bounds = { desktop: { ax: 430, ay: 215, yShift: -10 }, mobile: { ax: 95, ay: 250, yShift: 0 } };

	test.each([
		[2, 'desktop'],
		[3, 'desktop'],
		[4, 'desktop'],
		[5, 'desktop'],
		[8, 'desktop'],
		[20, 'desktop'],
		[2, 'mobile'],
		[4, 'mobile'],
		[8, 'mobile'],
		[20, 'mobile'],
	] as const)('keeps %i photos on %s within the bounds', (n, device) => {
		const { ax, ay, yShift } = bounds[device];
		for (const start of [0.137, 0.42, 0.9]) {
			const layout = scatterLayout(n, device, sequence(start));
			expect(layout).toHaveLength(n);
			for (const { x, y, rotate, scale } of layout) {
				expect(Math.abs(x)).toBeLessThanOrEqual(ax + 1);
				expect(Math.abs(y - yShift)).toBeLessThanOrEqual(ay + 1);
				expect(Math.abs(rotate)).toBeLessThanOrEqual(13);
				expect(scale).toBe(scatterScale(n, device));
			}
		}
	});

	test('places up to four photos on an ellipse on desktop', () => {
		for (const { x, y } of scatterLayout(3, 'desktop', sequence())) {
			const onEllipse = (x / (0.82 * 430)) ** 2 + ((y + 10) / (0.72 * 215)) ** 2;
			expect(onEllipse).toBeCloseTo(1, 1);
		}
	});

	test.each([
		[2, [-66, 66]],
		[3, [-132, 0, 132]],
		[4, [-187, -62, 63, 188]],
	])('stacks %i photos in a column on mobile, close enough for neighbors to overlap', (n, rows) => {
		const layout = scatterLayout(n, 'mobile', sequence());
		expect(layout.map(({ y }) => y).sort((a, b) => a - b)).toEqual(rows);
		for (const { x } of layout) {
			expect(Math.abs(x)).toBeGreaterThanOrEqual(38);
			expect(Math.abs(x)).toBeLessThanOrEqual(67);
		}
		expect(rows[1] - rows[0]).toBeLessThan(CARD_SIZE.mobile.height);
		// Neighbors in the column lie on opposite sides
		const sides = [...layout].sort((a, b) => a.y - b.y).map(({ x }) => Math.sign(x));
		expect(sides.every((side, index) => index === 0 || side === -sides[index - 1])).toBe(true);
	});

	test.each([
		[3, 'mobile', 390, 620],
		[8, 'mobile', 390, 620],
		[20, 'mobile', 390, 700],
		[20, 'desktop', 1200, 1500],
	] as const)('goes sideways and less high with room to the sides: %i photos on %s', (n, device, fit, wide) => {
		const tight = scatterExtent(scatterLayout(n, device, sequence(), { width: fit }), device);
		const roomy = scatterExtent(scatterLayout(n, device, sequence(), { width: wide }), device);

		expect(roomy.left + roomy.right).toBeGreaterThan(tight.left + tight.right + 60);
		expect(roomy.up + roomy.down).toBeLessThan(tight.up + tight.down - 60);
		expect(roomy.left + roomy.right).toBeLessThanOrEqual(wide);
		// Still a mix: the photos never end up in one row
		expect(roomy.up + roomy.down).toBeGreaterThan(CARD_SIZE[device].height * 1.3);
	});

	test('keeps a few photos on desktop as they are, however wide the page', () => {
		expect(scatterLayout(3, 'desktop', sequence(), { width: 1800 })).toEqual(scatterLayout(3, 'desktop', sequence()));
	});

	test('keeps the first photo near the center of the spiral', () => {
		const [first] = scatterLayout(20, 'desktop', sequence());
		expect(Math.hypot(first.x / 430, (first.y + 10) / 215)).toBeLessThan(0.09);
	});

	test('differs from one scatter to the next', () => {
		const rng = sequence();
		expect(scatterLayout(8, 'desktop', rng)).not.toEqual(scatterLayout(8, 'desktop', rng));
	});

	test.each([
		[6, 'mobile', 390],
		[9, 'mobile', 358],
		[20, 'desktop', 1200],
		[8, 'desktop', 900],
	] as const)('keeps %i rotated photos inside a %s container of %ipx', (n, device, width) => {
		const { width: cardWidth, height: cardHeight } = CARD_SIZE[device];
		for (let run = 0; run < 50; run += 1) {
			const start = (0.137 + run * 0.0173) % 1;
			const outside = scatterLayout(n, device, sequence(start), { width }).filter((placed) => {
				const angle = (Math.abs(placed.rotate) * Math.PI) / 180;
				const reach = ((cardWidth * Math.cos(angle) + cardHeight * Math.sin(angle)) * placed.scale) / 2;

				return Math.abs(placed.x) + reach > width / 2 + 0.5;
			});
			// With the start in the output, a failing layout can be laid out again
			expect({ start, outside }).toEqual({ start, outside: [] });
		}
	});

	test.each([
		['desktop', 160],
		['mobile', 200],
	] as const)('moves the whole scatter down when the pile lies near the top of the page on %s', (device, above) => {
		const free = scatterLayout(20, device, sequence());
		const shifted = scatterLayout(20, device, sequence(), { above });
		const shift = shifted[0].y - free[0].y;

		expect(shift).toBeGreaterThan(0);
		expect(shifted.map(({ y }) => y - shift)).toEqual(free.map(({ y }) => y));
		expect(scatterExtent(shifted, device).up).toBeLessThanOrEqual(above);
		expect(scatterLayout(20, device, sequence(), { above: 2000 })).toEqual(free);
	});

	test('measures how far the photos reach from the pile to each side', () => {
		expect(scatterExtent([card(0, -200), card(-300, 150, 0, 0.5), card(40, 20)], 'desktop')).toEqual({
			up: 303,
			down: 201.5,
			left: 375,
			right: 190,
		});
		// A rotated photo reaches further
		expect(scatterExtent([card(0, 0, 13)], 'desktop').up).toBeCloseTo(
			150 * Math.sin((13 * Math.PI) / 180) + 103 * Math.cos((13 * Math.PI) / 180),
		);
		expect(scatterExtent([], 'desktop')).toEqual({ up: 0, down: 0, left: 0, right: 0 });
	});

	test('moves the photos closer together in a narrow container', () => {
		for (const { x } of scatterLayout(20, 'desktop', sequence(), { width: 800 })) {
			expect(Math.abs(x)).toBeLessThanOrEqual(231);
		}
	});
});

describe('freeCorner', () => {
	const device: GalleryDevice = 'desktop';
	const { width } = CARD_SIZE[device];

	test('uses the top right corner of a card nothing lies on', () => {
		expect(freeCorner([card(0, 0)], 0, device)).toBe('top-right');
		expect(freeCorner([card(600, 0), card(0, 0)], 1, device)).toBe('top-right');
	});

	test('ignores cards below', () => {
		expect(freeCorner([card(0, 0), card(100, -40)], 0, device)).toBe('top-right');
	});

	test('moves to the top left when a card covers the top right', () => {
		expect(freeCorner([card(width / 2, -60), card(0, 0)], 1, device)).toBe('top-left');
	});

	test('moves to the bottom when a card covers the whole top edge', () => {
		expect(freeCorner([card(0, -100), card(0, 0)], 1, device)).toBe('bottom-right');
	});

	test('moves to the bottom left when only that corner is free', () => {
		expect(freeCorner([card(0, -100), card(width / 2, 60), card(0, 0)], 2, device)).toBe('bottom-left');
	});

	test('falls back to the top right when every corner is covered', () => {
		expect(freeCorner([card(2, 0, 2), card(0, 0)], 1, device)).toBe('top-right');
	});

	test('takes the rotation of the card above into account', () => {
		// Unrotated, the card above would reach over the corner
		expect(freeCorner([card(250, -40, 0), card(0, 0)], 1, device)).toBe('top-left');
		expect(freeCorner([card(250, -40, 90), card(0, 0)], 1, device)).toBe('top-right');
	});

	test('takes the scale of the cards into account', () => {
		expect(freeCorner([card(250, 0, 0, 1), card(0, 0)], 1, device)).toBe('top-left');
		expect(freeCorner([card(250, 0, 0, 0.5), card(0, 0)], 1, device)).toBe('top-right');
	});
});

describe('hoverNudge', () => {
	const device: GalleryDevice = 'desktop';

	test('moves a photo away from the photo lying on it, and a little in the other direction too', () => {
		expect(hoverNudge([card(100, 0), card(0, 0)], 1, device)).toEqual({ x: -7, y: -4 });
		expect(hoverNudge([card(0, -80), card(0, 0)], 1, device)).toEqual({ x: 4, y: 7 });
		expect(hoverNudge([card(0, -80), card(-40, 0)], 1, device).x).toBeLessThan(0);
	});

	test('moves away from all photos lying on it together', () => {
		const { x, y } = hoverNudge([card(120, 0), card(0, 90), card(0, 0)], 2, device);

		expect(x).toBeCloseTo(-4.9, 1);
		expect(y).toBeCloseTo(-4.9, 1);
	});

	test('lifts a photo that nothing covers, up and away from the pile center', () => {
		expect(hoverNudge([card(0, 0)], 0, device)).toEqual({ x: 4, y: -4 });
		expect(hoverNudge([card(-200, 50)], 0, device)).toEqual({ x: -4, y: -4 });
		// Photos below it and photos far away do not count
		expect(hoverNudge([card(0, 0), card(40, 10)], 0, device)).toEqual({ x: 4, y: -4 });
		expect(hoverNudge([card(400, 0), card(0, 0)], 1, device)).toEqual({ x: 4, y: -4 });
	});

	test('always moves in both directions', () => {
		for (const start of [0.137, 0.42, 0.9]) {
			const cards = scatterLayout(20, device, sequence(start)).map((placed) => ({ ...placed, rotate: 0, scale: 1 }));
			cards.forEach((_, index) => {
				const { x, y } = hoverNudge(cards, index, device);
				expect(Math.abs(x)).toBeGreaterThanOrEqual(4);
				expect(Math.abs(y)).toBeGreaterThanOrEqual(4);
				expect(Math.hypot(x, y)).toBeLessThanOrEqual(8.1);
			});
		}
	});

	test('moves the same distance on the page whatever the rotation and scale of the photo', () => {
		const { x, y } = hoverNudge([card(100, 0), card(0, 0, 13, 0.5)], 1, device);
		const angle = (13 * Math.PI) / 180;

		// Back on the page: rotated and scaled with the photo
		expect((x * Math.cos(angle) - y * Math.sin(angle)) * 0.5).toBeCloseTo(-7, 0);
		expect((x * Math.sin(angle) + y * Math.cos(angle)) * 0.5).toBeCloseTo(-4, 0);
	});
});

describe('stageMetrics', () => {
	// The title positions of the design prototypes, measured from the pile center
	test.each([
		['desktop', 179],
		['mobile', 134],
	] as const)('places the title of a stacked pile on %s as designed', (device, titleOffset) => {
		for (const n of [3, 8, 20]) {
			expect(stageMetrics(n, device, 'stacked').titleOffset).toBe(titleOffset);
		}
	});

	test('moves the title of a spread pile down by what the pile grows', () => {
		for (const device of ['desktop', 'mobile'] as const) {
			const spread = stageMetrics(8, device);
			const stacked = stageMetrics(8, device, 'stacked');
			expect(spread.titleOffset - stacked.titleOffset).toBe(Math.round(24 * pileScale('spread', device) - 12));
		}
	});

	test('takes the room of the pile, not of the scattered photos', () => {
		for (const device of ['desktop', 'mobile'] as const) {
			const { width, height } = CARD_SIZE[device];
			for (const pile of ['spread', 'stacked'] as const) {
				const { center } = stageMetrics(20, device, pile);
				expect(center).toBeLessThan(scatterExtent(scatterLayout(20, device, sequence()), device).up);
				for (const { y, rotate } of pileLayout('gallery', 20, pile)) {
					const angle = (Math.abs(rotate) * Math.PI) / 180;
					const reach = (width / 2) * Math.sin(angle) + (height / 2) * Math.cos(angle);
					expect(Math.abs(y) * pileScale(pile, device) + reach).toBeLessThan(center);
				}
			}
		}
	});

	test('needs less room for a single photo', () => {
		expect(stageMetrics(1, 'desktop')).toEqual({ center: 115, titleOffset: 135 });
	});
});

describe('detail track', () => {
	test.each([
		[undefined, 19 / 12],
		[1.5, 1.5],
		[0.75, 0.75],
		[1, 1],
		[16 / 9, 19 / 12],
		[3, 19 / 12],
	])('shows a photo with ratio %s %s track heights wide', (aspectRatio, width) => {
		expect(detailWidth(aspectRatio)).toBeCloseTo(width);
	});

	test('centers a photo by the widths of the photos before it and half its own', () => {
		const ratios = [1.5, 0.75, 3, undefined];

		expect(detailTrackOffset(ratios, 0)).toBeCloseTo(0.75);
		expect(detailTrackOffset(ratios, 1)).toBeCloseTo(1.5 + 0.375);
		expect(detailTrackOffset(ratios, 2)).toBeCloseTo(1.5 + 0.75 + 19 / 24);
		expect(detailTrackOffset(ratios, 3)).toBeCloseTo(1.5 + 0.75 + 19 / 12 + 19 / 24);
	});
});

describe('detail column', () => {
	// Photos of 224px with a 16px gap and 12px padding, as on a 390px phone
	const column = (count: number) => ({
		photos: Array.from({ length: count }, (_, index) => ({ top: 12 + index * 240, height: 224 })),
		scrollHeight: 24 + count * 240 - 16,
	});

	test('centers the tapped photo within the scroll range', () => {
		const { photos, scrollHeight } = column(20);
		expect(centeredScrollTop(photos[0], 600, scrollHeight)).toBe(0);
		expect(centeredScrollTop(photos[5], 600, scrollHeight)).toBe(12 + 5 * 240 - 188);
		expect(centeredScrollTop(photos[19], 600, scrollHeight)).toBe(scrollHeight - 600);
	});

	test('does not scroll when all photos fit', () => {
		const { photos, scrollHeight } = column(3);
		expect(centeredScrollTop(photos[2], 760, Math.max(760, scrollHeight))).toBe(0);
	});

	test('counts a photo as the current one wherever it was centered, also next to the ends', () => {
		const { photos, scrollHeight } = column(18);
		photos.forEach((photo, index) => {
			expect(currentPhotoInColumn(photos, centeredScrollTop(photo, 600, scrollHeight), 600, scrollHeight)).toBe(index);
		});
	});

	test('moves on to the next photo halfway between two centered positions', () => {
		const { photos, scrollHeight } = column(18);
		const fifth = centeredScrollTop(photos[5], 600, scrollHeight);

		expect(currentPhotoInColumn(photos, fifth + 110, 600, scrollHeight)).toBe(5);
		expect(currentPhotoInColumn(photos, fifth + 130, 600, scrollHeight)).toBe(6);
	});

	test('takes the first and the last of photos that share a scroll position at the ends', () => {
		// Short photos: the first two both sit at the top, the last two both at the bottom
		const photos = [0, 1, 2, 3, 4, 5].map((index) => ({ top: index * 100, height: 80 }));

		expect(currentPhotoInColumn(photos, 0, 400, 580)).toBe(0);
		expect(currentPhotoInColumn(photos, 180, 400, 580)).toBe(5);
	});

	test('reaches the first and the last photo at the ends', () => {
		const { photos, scrollHeight } = column(20);
		expect(currentPhotoInColumn(photos, 0, 600, scrollHeight)).toBe(0);
		expect(currentPhotoInColumn(photos, scrollHeight - 600, 600, scrollHeight)).toBe(19);
	});

	test('reaches every photo of a column that barely scrolls', () => {
		const { photos, scrollHeight } = column(3);
		const maxScroll = scrollHeight - 610;
		expect(currentPhotoInColumn(photos, 0, 610, scrollHeight)).toBe(0);
		expect(currentPhotoInColumn(photos, maxScroll / 2, 610, scrollHeight)).toBe(1);
		expect(currentPhotoInColumn(photos, maxScroll, 610, scrollHeight)).toBe(2);
	});
});
