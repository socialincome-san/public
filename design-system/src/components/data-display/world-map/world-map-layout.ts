import { type WorldMapFrame } from './world-map-geometry';

// An entry resolved to a position on the map, in the coordinates of the geometry
export type WorldMapAnchor<T> = {
	x: number;
	y: number;
	// Set when the position is the visual centre of a country rather than exact coordinates
	countryCode?: string;
	entry: T;
};

// One point on the map: a single entry, or several gathered into a cluster
export type WorldMapGroup<T> = {
	id: string;
	x: number;
	y: number;
	countryCode?: string;
	entries: T[];
};

// Groups entries that sit on the same spot: all entries placed at the centre of a country always form one group, and
// coordinate entries merge when they lie within `radius` of a group (in map units). Greedy and deterministic, so the
// server and the client agree on the result.
export const groupWorldMapAnchors = <T extends { id: string }>(
	anchors: WorldMapAnchor<T>[],
	radius: number,
): WorldMapGroup<T>[] => {
	const groups: (WorldMapGroup<T> & { sumX: number; sumY: number })[] = [];
	const byCountry = new Map<string, (typeof groups)[number]>();
	// West to east, so group order follows the map and ids are stable
	const sorted = [...anchors].sort((a, b) => a.x - b.x || a.y - b.y || a.entry.id.localeCompare(b.entry.id));

	for (const anchor of sorted) {
		if (anchor.countryCode) {
			const existing = byCountry.get(anchor.countryCode);
			if (existing) {
				existing.entries.push(anchor.entry);
				continue;
			}
			const group = {
				id: `country-${anchor.countryCode}`,
				x: anchor.x,
				y: anchor.y,
				countryCode: anchor.countryCode,
				entries: [anchor.entry],
				sumX: anchor.x,
				sumY: anchor.y,
			};
			byCountry.set(anchor.countryCode, group);
			groups.push(group);
			continue;
		}
		const nearest = groups.reduce<{ group: (typeof groups)[number] | null; distance: number }>(
			(best, group) => {
				// A country group only absorbs points of the same country, which have no coordinates of their own
				if (group.countryCode) {
					return best;
				}
				const distance = Math.hypot(group.x - anchor.x, group.y - anchor.y);

				return distance < best.distance ? { group, distance } : best;
			},
			{ group: null, distance: radius },
		);
		if (nearest.group) {
			nearest.group.entries.push(anchor.entry);
			nearest.group.sumX += anchor.x;
			nearest.group.sumY += anchor.y;
			nearest.group.x = nearest.group.sumX / nearest.group.entries.length;
			nearest.group.y = nearest.group.sumY / nearest.group.entries.length;
			continue;
		}
		groups.push({
			id: `point-${anchor.entry.id}`,
			x: anchor.x,
			y: anchor.y,
			entries: [anchor.entry],
			sumX: anchor.x,
			sumY: anchor.y,
		});
	}

	return groups.map((group) => ({
		id: group.id,
		x: Math.round(group.x * 10) / 10,
		y: Math.round(group.y * 10) / 10,
		countryCode: group.countryCode,
		entries: group.entries,
	}));
};

// An entry slightly beyond the frame still widens it, like an island state on the africa map; one further out, such as
// an American university on the Europe focus, is left off instead
const OUTLIER_REACH = 0.12;
const OUTLIER_MARGIN_SHARE = 0.055;

export const isInWorldMapFrame = (frame: WorldMapFrame, { x, y }: { x: number; y: number }) =>
	x >= frame.x && x <= frame.x + frame.width && y >= frame.y && y <= frame.y + frame.height;

// The frame, widened sideways for points slightly beyond it
export const widenWorldMapFrame = (base: WorldMapFrame, points: { x: number; y: number }[]): WorldMapFrame => {
	const reach = base.width * OUTLIER_REACH;
	const margin = base.width * OUTLIER_MARGIN_SHARE;
	const baseRight = base.x + base.width;
	const outliers = points
		// A point above or below the frame stays off the map, so it must not widen it
		.filter(({ y }) => y >= base.y && y <= base.y + base.height)
		.map(({ x }) => x)
		.filter((x) => (x < base.x && x > base.x - reach) || (x > baseRight && x < baseRight + reach));
	if (outliers.length === 0) {
		return base;
	}
	const left = Math.min(base.x, ...outliers.map((x) => x - margin));
	const right = Math.max(baseRight, ...outliers.map((x) => x + margin));

	return { ...base, x: left, width: right - left };
};

// A frame fitted around the given points, padded, and no smaller than `minShare` of the base frame, so a handful of
// close entries does not zoom in absurdly far. Falls back to the base frame without points.
export const fitWorldMapFrame = (
	base: WorldMapFrame,
	points: { x: number; y: number }[],
	padding = 0.16,
	minShare = 0.22,
): WorldMapFrame => {
	if (points.length === 0) {
		return base;
	}
	const xs = points.map(({ x }) => x);
	const ys = points.map(({ y }) => y);
	const minWidth = base.width * minShare;
	const spanX = Math.max(...xs) - Math.min(...xs);
	const spanY = Math.max(...ys) - Math.min(...ys);
	const width = Math.max(minWidth, spanX * (1 + 2 * padding));
	const height = Math.max((minWidth * base.height) / base.width, spanY * (1 + 2 * padding));
	const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
	const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
	// Stay within the base frame where possible, so the crop never shows land the geometry does not have
	const x = Math.max(base.x, Math.min(centerX - width / 2, base.x + base.width - width));
	const y = Math.max(base.y, Math.min(centerY - height / 2, base.y + base.height - height));

	return {
		x: Math.round(x * 10) / 10,
		y: Math.round(y * 10) / 10,
		width: Math.round(Math.min(width, base.width) * 10) / 10,
		height: Math.round(Math.min(height, base.height) * 10) / 10,
	};
};

type WorldMapPillRect = { x: number; y: number; width: number; height: number };

type PillPlacementInput = {
	// Anchor position in px
	x: number;
	y: number;
	// Measured pill size in px
	width: number;
	height: number;
};

export type WorldMapPillPlacement = {
	// Top-left corner of the pill in px, or null when no free spot was found
	rect: WorldMapPillRect | null;
	// The pill sits away from its anchor and gets a connecting line
	displaced: boolean;
};

const overlaps = (a: WorldMapPillRect, b: WorldMapPillRect, gap: number) =>
	a.x < b.x + b.width + gap && a.x + a.width + gap > b.x && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;

// Where a pill may sit relative to its anchor, in units of its own size; tried in order
const PILL_SPOTS: { dx: number; dy: number; displaced: boolean }[] = [
	{ dx: 0, dy: -1.1, displaced: false },
	{ dx: 0, dy: 0.55, displaced: false },
	{ dx: 0.6, dy: -0.3, displaced: false },
	{ dx: -0.6, dy: -0.3, displaced: false },
	{ dx: 0.75, dy: -1.3, displaced: true },
	{ dx: -0.75, dy: -1.3, displaced: true },
	{ dx: 0, dy: -2.2, displaced: true },
	{ dx: 0.75, dy: 0.9, displaced: true },
	{ dx: -0.75, dy: 0.9, displaced: true },
	{ dx: 0, dy: 1.7, displaced: true },
];

// Places pills around their anchors without overlaps: each pill tries a ring of spots near its anchor and takes the
// first free one; a pill that finds none stays hidden behind its marker. Deterministic for a given container size.
export const placeWorldMapPills = (
	pills: PillPlacementInput[],
	container: { width: number; height: number },
	gap = 4,
): WorldMapPillPlacement[] => {
	const placed: WorldMapPillRect[] = [];

	return pills.map(({ x, y, width, height }) => {
		for (const spot of PILL_SPOTS) {
			const rect = {
				// Keep the pill inside the container sideways; vertical overflow hides the spot instead
				x: Math.max(2, Math.min(x - width / 2 + spot.dx * width, container.width - width - 2)),
				y: y - height / 2 + spot.dy * height * 1.6,
				width,
				height,
			};
			if (rect.y < 2 || rect.y + height > container.height - 2) {
				continue;
			}
			if (placed.some((other) => overlaps(rect, other, gap))) {
				continue;
			}
			placed.push(rect);
			const center = { x: rect.x + width / 2, y: rect.y + height / 2 };

			return { rect, displaced: spot.displaced || Math.hypot(center.x - x, center.y - y) > height * 1.4 };
		}

		return { rect: null, displaced: false };
	});
};
