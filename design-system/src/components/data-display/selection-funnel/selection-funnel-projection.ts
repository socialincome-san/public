export type Camera = { lon: number; lat: number; zoom: number };
export type Viewport = { width: number; height: number };
export type Point = { x: number; y: number };

const RADIANS = Math.PI / 180;
// At zoom 1 the whole world takes this share of the width
const WORLD_WIDTH_SHARE = 0.94;

export const easeInOutCubic = (t: number) => {
	const clamped = Math.min(1, Math.max(0, t));

	return clamped < 0.5 ? 4 * clamped ** 3 : 1 - (-2 * clamped + 2) ** 3 / 2;
};

export const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

// Pixels per degree on the flat map
export const getMapScale = (camera: Camera, { width }: Viewport) => (camera.zoom * width * WORLD_WIDTH_SHARE) / 360;

export const projectFlat = (lon: number, lat: number, camera: Camera, viewport: Viewport): Point => {
	const scale = getMapScale(camera, viewport);

	return {
		x: viewport.width / 2 + (lon - camera.lon) * scale,
		y: viewport.height / 2 - (lat - camera.lat) * scale,
	};
};

// A globe centred on the canvas; `depth` is 1 facing the viewer, 0 on the rim and negative on the back
export const projectGlobe = (
	lon: number,
	lat: number,
	center: { lon: number; lat: number },
	radius: number,
	viewport: Viewport,
): Point & { depth: number } => {
	const phi = lat * RADIANS;
	const phi0 = center.lat * RADIANS;
	const deltaLambda = (lon - center.lon) * RADIANS;
	const cosPhi = Math.cos(phi);

	return {
		x: viewport.width / 2 + radius * cosPhi * Math.sin(deltaLambda),
		y: viewport.height / 2 - radius * (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * cosPhi * Math.cos(deltaLambda)),
		depth: Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * cosPhi * Math.cos(deltaLambda),
	};
};

// A critically damped spring (Unity's SmoothDamp): it keeps its speed between frames, so a camera starts gently,
// never overshoots, and a new target mid-way bends the path instead of jerking it
const smoothDamp = (current: number, target: number, velocity: number, smoothTimeMs: number, elapsedMs: number) => {
	const omega = 2 / smoothTimeMs;
	const x = omega * elapsedMs;
	const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
	const change = current - target;
	const temp = (velocity + omega * change) * elapsedMs;

	return { value: target + (change + temp) * decay, velocity: (velocity - omega * temp) * decay };
};

// Velocities per millisecond, zoom in log space so every doubling takes as long
export type CameraMotion = { camera: Camera; velocity: Camera };

export const followCamera = (
	{ camera, velocity }: CameraMotion,
	target: Camera,
	elapsedMs: number,
	smoothTimeMs = 520,
): CameraMotion => {
	const lon = smoothDamp(camera.lon, target.lon, velocity.lon, smoothTimeMs, elapsedMs);
	const lat = smoothDamp(camera.lat, target.lat, velocity.lat, smoothTimeMs, elapsedMs);
	const zoom = smoothDamp(Math.log(camera.zoom), Math.log(target.zoom), velocity.zoom, smoothTimeMs, elapsedMs);

	return {
		camera: { lon: lon.value, lat: lat.value, zoom: Math.exp(zoom.value) },
		velocity: { lon: lon.velocity, lat: lat.velocity, zoom: zoom.velocity },
	};
};
