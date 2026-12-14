export type GalleryDevice = 'desktop' | 'mobile';

// Offsets from the pile center in px, rotation in degrees
export type CardTransform = { x: number; y: number; rotate: number; scale: number };

export type Corner = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';

export type PileStyle = 'spread' | 'stacked';

/** A gallery shows no more photos than this, in the pile and in the detail view. */
export const MAX_GALLERY_PHOTOS = 18;

export const CARD_SIZE: Record<GalleryDevice, { width: number; height: number }> = {
	desktop: { width: 300, height: 206 },
	mobile: { width: 220, height: 152 },
};

// `ax` and `ay` are how far the photo centers go sideways and up or down in a container of `fitWidth`. In a
// narrower one the photos move closer together; a wider one lets them go sideways, up to `maxAx`, and less high
const SCATTER_BOUNDS: Record<GalleryDevice, { ax: number; ay: number; yShift: number; fitWidth: number; maxAx: number }> = {
	desktop: { ax: 430, ay: 215, yShift: -10, fitWidth: 1200, maxAx: 560 },
	mobile: { ax: 95, ay: 250, yShift: 0, fitWidth: 390, maxAx: 260 },
};

// Title offsets below the pile center, taken from the design: they clear the most rotated card and its shadow
const PILE_TITLE_OFFSET: Record<GalleryDevice, number> = { desktop: 179, mobile: 134 };
const SINGLE_TITLE_GAP = 32;

// Offsets on a phone; `desktopScale` widens them for the larger photos. The spread offsets and rotation keep
// a photo inside a 320px screen
const PILE: Record<PileStyle, { x: number; y: number; rotation: number; desktopScale: number }> = {
	spread: { x: 36, y: 24, rotation: 12, desktopScale: 1.7 },
	stacked: { x: 12, y: 12, rotation: 14, desktopScale: 1 },
};
// The detail frame on desktop: 760 × 480
export const DETAIL_FRAME_RATIO = 19 / 12;
const SCATTER_ROTATION = 13;
// A little less than the height of a photo on a phone
const MOBILE_COLUMN_STEP = 132;
const GOLDEN_ANGLE = 2.39996;
const FULL_TURN = Math.PI * 2;
const BADGE_INSET = 26;
// In pixels on the page: the most in the direction that shows more of the photo, the least in the other one
const HOVER_NUDGE = { most: 7, least: 4 };
// Room for the part of the card shadow that reaches above a card
const SHADOW_ABOVE = 12;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

const hashSeed = (seed: string) => {
	let hash = 2166136261;
	for (let index = 0; index < seed.length; index += 1) {
		hash = Math.imul(hash ^ seed.charCodeAt(index), 16777619);
	}

	return hash >>> 0;
};

// mulberry32: small, and the same sequence on the server and in every browser
const seededRandom = (seed: string) => {
	let state = hashSeed(seed);

	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;

		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
};

const randomInt = (rng: () => number, max: number) => Math.round((rng() * 2 - 1) * max);

export const pileScale = (style: PileStyle, device: GalleryDevice) => (device === 'desktop' ? PILE[style].desktopScale : 1);

/**
 * The pile: the first photo lies almost straight on top, the others peek out below it. Stacked, they lie almost
 * on top of each other; spread, they fan out around the first one, so more of each shows.
 */
export const pileLayout = (seed: string, n: number, style: PileStyle = 'spread'): CardTransform[] => {
	const rng = seededRandom(seed);
	const { x, y, rotation } = PILE[style];
	const phase = style === 'spread' ? rng() * FULL_TURN : 0;

	return Array.from({ length: n }, (_, index) => {
		if (index === 0) {
			return { x: 2, y: 0, rotate: 2, scale: 1 };
		}
		if (style === 'stacked') {
			return { x: randomInt(rng, x), y: randomInt(rng, y), rotate: randomInt(rng, rotation), scale: 1 };
		}
		// The golden angle sends neighbors in the pile to different sides
		const angle = phase + index * GOLDEN_ANGLE;
		const radius = 0.6 + 0.4 * rng();

		return {
			x: Math.round(Math.cos(angle) * x * radius),
			y: Math.round(Math.sin(angle) * y * radius),
			rotate: randomInt(rng, rotation),
			scale: 1,
		};
	});
};

export const scatterScale = (n: number, device: GalleryDevice) => {
	const atEight = device === 'desktop' ? 1 : 0.9;
	const fromTen = device === 'desktop' ? 0.78 : 0.72;
	if (n < 8) {
		return 1;
	}

	return n >= 10 ? fromTen : atEight + ((fromTen - atEight) * (n - 8)) / 2;
};

const shuffled = (n: number, rng: () => number) => {
	const order = Array.from({ length: n }, (_, index) => index);
	for (let index = n - 1; index > 0; index -= 1) {
		const other = Math.floor(rng() * (index + 1));
		[order[index], order[other]] = [order[other], order[index]];
	}

	return order;
};

/**
 * A new spread of the photos around the pile center. Up to four photos stay almost fully visible (an ellipse on
 * desktop, a zigzag column with overlapping corners on mobile); more than four follow a golden-angle spiral with
 * the first photo in the middle. The spread uses the room to the sides before it reaches up and down.
 */
export const scatterLayout = (
	n: number,
	device: GalleryDevice,
	rng: () => number,
	// The room around the pile center: the width to both sides together, and what lies above it on the page
	available: { width?: number; above?: number } = {},
): CardTransform[] => {
	const { ax: designAx, ay: designAy, yShift, fitWidth, maxAx } = SCATTER_BOUNDS[device];
	const width = available.width ?? fitWidth;
	const ax = Math.max(0, Math.min(maxAx, designAx + (width - fitWidth) / 2));
	// What the photos gain sideways they give up in height, though not all of it, so more of each photo shows
	const ay = designAy * Math.min(1, (designAx / ax) ** 0.75);
	const card = CARD_SIZE[device];
	const scale = scatterScale(n, device);
	const startAngle = rng() * FULL_TURN;
	const rows = shuffled(n, rng);

	const cards = Array.from({ length: n }, (_, index) => {
		let x: number;
		let y: number;
		if (n <= 4 && device === 'mobile') {
			// Neighbors go to opposite sides, close enough for their corners to overlap, so the column does not reach
			// far over the page
			const side = (rows[index] % 2 === 0) === startAngle < Math.PI ? 1 : -1;
			x = side * (0.4 + 0.3 * rng()) * ax;
			const step = Math.min(MOBILE_COLUMN_STEP, (1.5 * designAy) / Math.max(1, n - 1)) * (ay / designAy);
			y = (rows[index] - (n - 1) / 2) * step;
		} else if (n <= 4) {
			const angle = startAngle + (index * FULL_TURN) / n + (rng() - 0.5) * 0.34;
			// Already apart from each other: more room would only open gaps between them
			x = 0.82 * Math.min(ax, designAx) * Math.cos(angle);
			y = 0.72 * designAy * Math.sin(angle) + yShift;
		} else {
			const radius = index === 0 ? 0.08 * rng() : Math.min(1, Math.sqrt((index + 0.6) / n)) * (0.85 + rng() * 0.15);
			const angle = startAngle + index * GOLDEN_ANGLE + (rng() - 0.5) * 0.5;
			x = ax * radius * Math.cos(angle);
			y = ay * radius * Math.sin(angle) + yShift;
		}

		const rotate = randomInt(rng, SCATTER_ROTATION);
		const angle = toRadians(Math.abs(rotate));
		// A photo reaching past the container would make the page scroll sideways
		const reach = ((card.width * Math.cos(angle) + card.height * Math.sin(angle)) * scale) / 2;
		const maxX = Math.max(0, width / 2 - reach);

		return { x: Math.round(Math.max(-maxX, Math.min(maxX, x))), y: Math.round(y), rotate, scale };
	});
	// Near the top of the page the whole scatter moves down, so no photo leaves the page where nobody could reach it
	const shift = Math.max(0, Math.ceil(scatterExtent(cards, device).up - (available.above ?? Infinity)));

	return shift === 0 ? cards : cards.map((placed) => ({ ...placed, y: placed.y + shift }));
};

/** How far scattered photos reach from the pile center to each side. */
export const scatterExtent = (cards: CardTransform[], device: GalleryDevice) => {
	const { width, height } = CARD_SIZE[device];
	const sides = cards.map(({ x, y, rotate, scale }) => {
		const angle = toRadians(Math.abs(rotate));
		const reachX = ((width * Math.cos(angle) + height * Math.sin(angle)) * scale) / 2;
		const reachY = ((width * Math.sin(angle) + height * Math.cos(angle)) * scale) / 2;

		return { up: reachY - y, down: reachY + y, left: reachX - x, right: reachX + x };
	});

	return {
		up: Math.max(0, ...sides.map((side) => side.up)),
		down: Math.max(0, ...sides.map((side) => side.down)),
		left: Math.max(0, ...sides.map((side) => side.left)),
		right: Math.max(0, ...sides.map((side) => side.right)),
	};
};

const isInsideCard = (px: number, py: number, card: CardTransform, device: GalleryDevice) => {
	const { width, height } = CARD_SIZE[device];
	const angle = toRadians(-card.rotate);
	const dx = px - card.x;
	const dy = py - card.y;
	const localX = dx * Math.cos(angle) - dy * Math.sin(angle);
	const localY = dx * Math.sin(angle) + dy * Math.cos(angle);

	return Math.abs(localX) < (width * card.scale) / 2 && Math.abs(localY) < (height * card.scale) / 2;
};

const CORNERS: { corner: Corner; signX: number; signY: number }[] = [
	{ corner: 'top-right', signX: 1, signY: -1 },
	{ corner: 'top-left', signX: -1, signY: -1 },
	{ corner: 'bottom-right', signX: 1, signY: 1 },
	{ corner: 'bottom-left', signX: -1, signY: 1 },
];

/** The first corner of card `i` that no card above it covers. Cards are ordered top first, as in the pile. */
export const freeCorner = (cards: CardTransform[], i: number, device: GalleryDevice): Corner => {
	const card = cards[i];
	const { width, height } = CARD_SIZE[device];
	const angle = toRadians(card.rotate);
	const halfWidth = (width * card.scale) / 2 - BADGE_INSET;
	const halfHeight = (height * card.scale) / 2 - BADGE_INSET;
	const free = CORNERS.find(({ signX, signY }) => {
		const localX = signX * halfWidth;
		const localY = signY * halfHeight;
		const px = card.x + localX * Math.cos(angle) - localY * Math.sin(angle);
		const py = card.y + localX * Math.sin(angle) + localY * Math.cos(angle);

		return !cards.slice(0, i).some((above) => isInsideCard(px, py, above, device));
	});

	return free?.corner ?? 'top-right';
};

/**
 * A few pixels for a hovered card to move away from the cards lying on it, so a little more of it shows. It always
 * moves sideways and up or down at once, which reads as coming out of the pile: where nothing pushes it, it goes
 * up and away from the pile center. In the coordinates of the card itself, which is rotated and scaled.
 */
export const hoverNudge = (cards: CardTransform[], i: number, device: GalleryDevice) => {
	const card = cards[i];
	const { width, height } = CARD_SIZE[device];
	let awayX = 0;
	let awayY = 0;
	for (const above of cards.slice(0, i)) {
		const dx = card.x - above.x;
		const dy = card.y - above.y;
		const reach = (card.scale + above.scale) / 2;
		if (Math.abs(dx) < width * reach && Math.abs(dy) < height * reach) {
			const distance = Math.hypot(dx, dy) || 1;
			awayX += dx / distance;
			awayY += dy / distance;
		}
	}
	const length = Math.hypot(awayX, awayY);
	const covered = length >= 0.01;
	const sideways = Math.abs(awayX) >= 0.01 ? Math.sign(awayX) : card.x < 0 ? -1 : 1;
	const upOrDown = Math.abs(awayY) >= 0.01 ? Math.sign(awayY) : -1;
	const pageX = sideways * Math.max(HOVER_NUDGE.least, covered ? (Math.abs(awayX) / length) * HOVER_NUDGE.most : 0);
	const pageY = upOrDown * Math.max(HOVER_NUDGE.least, covered ? (Math.abs(awayY) / length) * HOVER_NUDGE.most : 0);
	const angle = toRadians(-card.rotate);

	return {
		x: Math.round(((pageX * Math.cos(angle) - pageY * Math.sin(angle)) / card.scale) * 10) / 10,
		y: Math.round(((pageX * Math.sin(angle) + pageY * Math.cos(angle)) / card.scale) * 10) / 10,
	};
};

const rotatedHalfHeight = (device: GalleryDevice, degrees: number) => {
	const { width, height } = CARD_SIZE[device];
	const angle = toRadians(degrees);

	return (width / 2) * Math.sin(angle) + (height / 2) * Math.cos(angle);
};

/**
 * The gallery takes the room of its pile and title; scattered photos reach past it, over the content above and
 * below. `center` is the pile center below the top edge, `titleOffset` the title below that center.
 */
export const stageMetrics = (n: number, device: GalleryDevice, pile: PileStyle = 'spread') => {
	const halfHeight = CARD_SIZE[device].height / 2;
	if (n < 2) {
		return { center: Math.round(halfHeight + SHADOW_ABOVE), titleOffset: Math.round(halfHeight + SINGLE_TITLE_GAP) };
	}
	const pileReach = PILE[pile].y * pileScale(pile, device);

	return {
		center: Math.round(rotatedHalfHeight(device, PILE[pile].rotation) + pileReach + SHADOW_ABOVE),
		// The offsets from the design are those of the stacked pile
		titleOffset: Math.round(PILE_TITLE_OFFSET[device] + pileReach - PILE.stacked.y),
	};
};

/**
 * How wide a photo is in the detail track, as a multiple of the track height: every photo is shown whole, a
 * panorama wider than the frame at a lower height.
 */
export const detailWidth = (aspectRatio = DETAIL_FRAME_RATIO) => Math.min(aspectRatio, DETAIL_FRAME_RATIO);

/** How far the detail track moves left to center a photo, in track heights; the gaps between the photos come on top. */
export const detailTrackOffset = (aspectRatios: (number | undefined)[], index: number) =>
	aspectRatios.slice(0, index).reduce<number>((sum, aspectRatio) => sum + detailWidth(aspectRatio), 0) +
	detailWidth(aspectRatios[index]) / 2;

/** The scroll position that centers a photo of the detail column, within the scroll range. */
export const centeredScrollTop = (photo: { top: number; height: number }, viewportHeight: number, scrollHeight: number) =>
	Math.max(0, Math.min(photo.top - (viewportHeight - photo.height) / 2, scrollHeight - viewportHeight));

/**
 * Which photo of the scrolling detail column counts as the current one: the one whose centered scroll position
 * is nearest, so a photo that was just centered is the current one. Photos near the ends can share the first or
 * the last scroll position; there the first and the last photo count.
 */
export const currentPhotoInColumn = (
	photos: { top: number; height: number }[],
	scrollTop: number,
	viewportHeight: number,
	scrollHeight: number,
) => {
	const atEnd = scrollTop >= scrollHeight - viewportHeight - 1;
	let nearest = 0;
	let nearestDistance = Infinity;
	photos.forEach((photo, index) => {
		const distance = Math.abs(centeredScrollTop(photo, viewportHeight, scrollHeight) - scrollTop);
		if (distance < nearestDistance || (atEnd && distance === nearestDistance)) {
			nearest = index;
			nearestDistance = distance;
		}
	});

	return nearest;
};
