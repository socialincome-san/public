// Writes the dots of the SelectionFunnel map. Run once with `npm run generate:selection-funnel-dots` and commit
// the JSON; the site never loads Natural Earth itself.
import { writeFile } from 'node:fs/promises';
import {
	applyBorderRule,
	type CommunityCenter,
	type CountryShape,
	type DenseCell,
	findCommunity,
	findCountry,
	FUNNEL_COUNTRIES,
	type Polygon,
	round2,
	sampleWorldGrid,
	SUB_SAHARAN_AFRICA,
} from '../src/components/data-display/selection-funnel/selection-funnel-dots.ts';

const SOURCE_URL =
	'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson';
const OUTPUT_PATH = new URL('../src/components/data-display/selection-funnel/selection-funnel-dots.json', import.meta.url);

// Placeholders until the coordinates of nominated communities are stored
const COMMUNITY_CENTERS: CommunityCenter[] = [
	{ country: 'SL', lat: 8.77, lon: -12.79 },
	{ country: 'SL', lat: 8.88, lon: -12.04 },
	{ country: 'SL', lat: 9.59, lon: -11.55 },
	{ country: 'SL', lat: 7.96, lon: -11.74 },
	{ country: 'SL', lat: 7.95, lon: -11.15 },
	{ country: 'LR', lat: 7.0, lon: -9.47 },
	{ country: 'LR', lat: 6.0, lon: -10.0 },
	{ country: 'LR', lat: 6.07, lon: -8.13 },
	{ country: 'GH', lat: 6.69, lon: -1.62 },
	{ country: 'GH', lat: 7.59, lon: -1.94 },
	{ country: 'GH', lat: 9.4, lon: -0.85 },
];
const COMMUNITY_RADIUS = 0.42;

type Feature = {
	properties: {
		ISO_A2_EH: string;
		ISO_A2: string;
		ADMIN: string;
		CONTINENT: string;
		REGION_WB: string;
		INCOME_GRP: string;
	};
	geometry: { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] };
};

// Natural Earth has no ISO code for a few areas; only Somaliland matters here
const toCode = ({ ISO_A2_EH, ISO_A2, ADMIN }: Feature['properties']) =>
	ADMIN === 'Somaliland' ? 'SO' : ISO_A2_EH !== '-99' ? ISO_A2_EH : ISO_A2;

// World Bank regions outside Sub-Saharan Africa, as numbered in POVERTY_REGIONS. The Bank now counts Afghanistan
// and Pakistan with the Middle East and North Africa; Natural Earth still has them in South Asia.
const POVERTY_REGION_CODES: Record<string, number> = {
	'Middle East & North Africa': 1,
	'South Asia': 2,
	'East Asia & Pacific': 3,
	'Latin America & Caribbean': 4,
	'Europe & Central Asia': 5,
};
const MOVED_TO_MIDDLE_EAST: ReadonlySet<string> = new Set(['AF', 'PK']);

// 0 for high-income countries, whose dots never stand for extreme poverty
const toPovertyRegion = (properties: Feature['properties']) => {
	if (properties.INCOME_GRP.includes('High income')) {
		return 0;
	}

	return MOVED_TO_MIDDLE_EAST.has(toCode(properties)) ? 1 : (POVERTY_REGION_CODES[properties.REGION_WB] ?? 0);
};

const toShape = (feature: Feature): CountryShape => {
	const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
	const points = polygons.flatMap((polygon) => polygon[0]);

	return {
		code: toCode(feature.properties),
		inAfrica: feature.properties.CONTINENT === 'Africa',
		povertyRegion: toPovertyRegion(feature.properties),
		polygons,
		bbox: [
			Math.min(...points.map(([lon]) => lon)),
			Math.min(...points.map(([, lat]) => lat)),
			Math.max(...points.map(([lon]) => lon)),
			Math.max(...points.map(([, lat]) => lat)),
		],
	};
};

// The download is trusted Natural Earth data; this only checks the shape the script relies on
const isFeatureCollection = (value: unknown): value is { features: Feature[] } =>
	typeof value === 'object' &&
	value !== null &&
	'features' in value &&
	Array.isArray(value.features) &&
	value.features.every(
		(feature: unknown) =>
			typeof feature === 'object' && feature !== null && 'properties' in feature && 'geometry' in feature,
	);

const generate = async () => {
	const response = await fetch(SOURCE_URL);
	if (!response.ok) {
		throw new Error(`Could not download Natural Earth countries (${response.status})`);
	}
	const payload: unknown = await response.json();
	if (!isFeatureCollection(payload)) {
		throw new Error('Natural Earth countries are not a GeoJSON FeatureCollection');
	}
	const countries = payload.features.map(toShape);

	// lat, lon, flags (1: Africa, 2: Sub-Saharan Africa, from 4 up: the poverty region times 4)
	const world = sampleWorldGrid(2.5, -56, 76).flatMap(({ lat, lon }) => {
		const country = findCountry(countries, lon, lat);
		if (!country) {
			return [];
		}

		const isSubSaharan = SUB_SAHARAN_AFRICA.has(country.code);

		return [
			round2(lat),
			round2(lon),
			(country.inAfrica ? 1 : 0) | (isSubSaharan ? 2 : 0) | (isSubSaharan ? 0 : country.povertyRegion << 2),
		];
	});

	const spacing = 0.3;
	const cells: DenseCell[] = [];
	for (let row = 0; 3 + row * spacing <= 16 + 1e-9; row++) {
		for (let col = 0; -18 + col * spacing <= 4 + 1e-9; col++) {
			const lat = 3 + row * spacing;
			const lon = -18 + col * spacing;
			const country = findCountry(countries, lon, lat);
			if (country) {
				cells.push({ row, col, lat, lon, country: country.code });
			}
		}
	}
	const funnelCountries: ReadonlySet<string> = new Set(FUNNEL_COUNTRIES);
	// lat, lon, country (1-based in FUNNEL_COUNTRIES, 0: none), community (1-based, 0: none)
	const westAfrica = applyBorderRule(cells, funnelCountries).flatMap((cell) => [
		round2(cell.lat),
		round2(cell.lon),
		FUNNEL_COUNTRIES.findIndex((code) => code === cell.country) + 1,
		cell.country ? findCommunity(cell, COMMUNITY_CENTERS, COMMUNITY_RADIUS) : 0,
	]);

	await writeFile(OUTPUT_PATH, `${JSON.stringify({ world, westAfrica })}\n`, 'utf8');
	console.info(`${world.length / 3} world dots, ${westAfrica.length / 4} West Africa dots`);
};

void generate().catch((error: unknown) => {
	console.error(error);
	process.exitCode = 1;
});
