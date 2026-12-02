// Build-time helpers that turn country polygons into the dots of the selection funnel.
// scripts/generate-selection-funnel-dots.ts runs them once and commits the result as JSON.

type LonLat = readonly [lon: number, lat: number];
// The outer ring first, holes after it
export type Polygon = readonly (readonly LonLat[])[];

export type CountryShape = {
	code: string;
	inAfrica: boolean;
	povertyRegion: number;
	polygons: readonly Polygon[];
	bbox: readonly [minLon: number, minLat: number, maxLon: number, maxLat: number];
};

export type DenseCell = {
	row: number;
	col: number;
	lat: number;
	lon: number;
	country: string | null;
};

export type CommunityCenter = { country: string; lat: number; lon: number };

// World Bank region "Sub-Saharan Africa"
export const SUB_SAHARAN_AFRICA: ReadonlySet<string> = new Set(
	'AO BJ BW BF BI CV CM CF TD KM CD CG CI GQ ER SZ ET GA GM GH GN GW KE LS LR MG MW ML MR MU MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG UG ZM ZW'.split(
		' ',
	),
);

// Order of the country index stored in the JSON, 0 meaning none of them
export const FUNNEL_COUNTRIES = ['SL', 'LR', 'GH'] as const;

const isInRing = (lon: number, lat: number, ring: readonly LonLat[]) => {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [lonI, latI] = ring[i];
		const [lonJ, latJ] = ring[j];
		if (latI > lat !== latJ > lat && lon < ((lonJ - lonI) * (lat - latI)) / (latJ - latI) + lonI) {
			inside = !inside;
		}
	}

	return inside;
};

const isInPolygon = (lon: number, lat: number, [outer, ...holes]: Polygon) =>
	isInRing(lon, lat, outer) && !holes.some((hole) => isInRing(lon, lat, hole));

export const findCountry = (countries: readonly CountryShape[], lon: number, lat: number) =>
	countries.find(
		({ bbox: [minLon, minLat, maxLon, maxLat], polygons }) =>
			lon >= minLon &&
			lon <= maxLon &&
			lat >= minLat &&
			lat <= maxLat &&
			polygons.some((polygon) => isInPolygon(lon, lat, polygon)),
	);

// Rows of equal latitude spacing; each row gets fewer points towards the poles, so the dots stay evenly spread on
// the globe
export const sampleWorldGrid = (spacing: number, minLat: number, maxLat: number) => {
	const points: { lat: number; lon: number }[] = [];
	for (let lat = minLat; lat <= maxLat + 1e-9; lat += spacing) {
		const count = Math.max(1, Math.floor((360 * Math.cos((lat * Math.PI) / 180)) / spacing));
		for (let i = 0; i < count; i++) {
			points.push({ lat, lon: -180 + ((i + 0.5) * 360) / count });
		}
	}

	return points;
};

// A dot next to a dot of another of the given countries belongs to none, which leaves a line of plain dots
// between neighbours such as Sierra Leone and Liberia
export const applyBorderRule = (cells: readonly DenseCell[], countries: ReadonlySet<string>): DenseCell[] => {
	const byPosition = new Map(cells.map((cell) => [`${cell.row}:${cell.col}`, cell]));
	const countryAt = (row: number, col: number) => byPosition.get(`${row}:${col}`)?.country ?? null;

	return cells.map((cell) => {
		if (!cell.country || !countries.has(cell.country)) {
			return { ...cell, country: null };
		}
		for (let rowOffset = -1; rowOffset <= 1; rowOffset++) {
			for (let colOffset = -1; colOffset <= 1; colOffset++) {
				const neighbour = countryAt(cell.row + rowOffset, cell.col + colOffset);
				if (neighbour && neighbour !== cell.country && countries.has(neighbour)) {
					return { ...cell, country: null };
				}
			}
		}

		return cell;
	});
};

// 1-based id of the nearest community of the same country within the radius (degrees), 0 for none
export const findCommunity = (cell: DenseCell, centers: readonly CommunityCenter[], radius: number) => {
	let nearest = 0;
	let nearestDistance = radius;
	centers.forEach((center, index) => {
		const distance = Math.hypot(center.lat - cell.lat, center.lon - cell.lon);
		if (center.country === cell.country && distance <= nearestDistance) {
			nearest = index + 1;
			nearestDistance = distance;
		}
	});

	return nearest;
};

export const round2 = (value: number) => Math.round(value * 100) / 100;
