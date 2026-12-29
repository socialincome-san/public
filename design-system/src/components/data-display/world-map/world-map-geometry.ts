// The world map's geometry comes pre-projected, like the africa map's: Natural Earth countries (public domain) as SVG
// path data, one module per focus region under ./geometry. The world uses the familiar Mercator projection, every
// region a Lambert azimuthal equal-area projection centred on it.

export type WorldMapFrame = { x: number; y: number; width: number; height: number };

export type WorldMapShape = {
	// Lowercase ISO 3166-1 alpha-2 code
	code: string;
	// SVG path data
	d: string;
	// Visual centre of the largest landmass
	x: number;
	y: number;
	// Radius of the largest circle that fits into that landmass
	r: number;
};

// Parameters of the projection the shapes were generated with, enough to project further points at runtime
export type WorldMapProjection = {
	type: 'mercator' | 'azimuthalEqualArea';
	// [longitude, latitude] rotation, as d3-geo defines it
	rotate: [number, number];
	scale: number;
	translate: [number, number];
};

export type WorldMapGeometry = {
	projection: WorldMapProjection;
	// Named crops of the map; a geometry can carry several (europe also frames the EU)
	frames: Record<string, WorldMapFrame>;
	// Visual centres of countries too small for a path at this scale, so entries there stay placeable
	anchors?: Record<string, { x: number; y: number }>;
	shapes: WorldMapShape[];
};

const RADIANS = Math.PI / 180;

// The Web Mercator cut: beyond it y runs towards infinity and would wreck frame fitting
const MERCATOR_MAX_PHI = 85.051129 * RADIANS;

const mercatorRaw = (lambda: number, phi: number): [number, number] => [
	lambda,
	Math.log(Math.tan(Math.PI / 4 + Math.max(-MERCATOR_MAX_PHI, Math.min(MERCATOR_MAX_PHI, phi)) / 2)),
];

const azimuthalEqualAreaRaw = (lambda: number, phi: number): [number, number] => {
	const k = Math.sqrt(2 / (1 + Math.cos(phi) * Math.cos(lambda)));

	return [k * Math.cos(phi) * Math.sin(lambda), k * Math.sin(phi)];
};

/**
 * Projects a longitude and latitude into the map coordinates of a geometry: the inverse of what generated the shapes.
 * Returns null for a point on the far side of a regional projection.
 */
export const projectWorldMapPoint = (
	{ projection }: WorldMapGeometry,
	longitude: number,
	latitude: number,
): { x: number; y: number } | null => {
	const [rotateLambda, rotatePhi] = projection.rotate;
	// Rotation on the sphere, as d3-geo applies it: first around the poles, then the latitude rotation
	const lambda = (longitude + rotateLambda) * RADIANS;
	const phi = latitude * RADIANS;
	const deltaPhi = rotatePhi * RADIANS;
	const cosPhi = Math.cos(phi);
	const x = Math.cos(lambda) * cosPhi;
	const y = Math.sin(lambda) * cosPhi;
	const z = Math.sin(phi);
	const k = z * Math.cos(deltaPhi) + x * Math.sin(deltaPhi);
	const rotatedLambda = Math.atan2(y, x * Math.cos(deltaPhi) - z * Math.sin(deltaPhi));
	const rotatedPhi = Math.asin(k);

	if (projection.type === 'azimuthalEqualArea' && Math.cos(rotatedPhi) * Math.cos(rotatedLambda) <= -0.999) {
		return null;
	}
	const [rawX, rawY] =
		projection.type === 'mercator'
			? mercatorRaw(rotatedLambda, rotatedPhi)
			: azimuthalEqualAreaRaw(rotatedLambda, rotatedPhi);
	const pointX = projection.translate[0] + projection.scale * rawX;
	const pointY = projection.translate[1] - projection.scale * rawY;

	return Number.isFinite(pointX) && Number.isFinite(pointY) ? { x: pointX, y: pointY } : null;
};
