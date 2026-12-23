import { easeInOutCubic, followCamera, projectFlat, projectGlobe } from './selection-funnel-projection';

const viewport = { width: 1000, height: 500 };

describe('projectFlat', () => {
	it('puts the camera center in the middle of the canvas', () => {
		expect(projectFlat(10, 12, { lon: 10, lat: 12, zoom: 3 }, viewport)).toEqual({ x: 500, y: 250 });
	});

	it('fits the whole world into 94% of the width at zoom 1', () => {
		const camera = { lon: 0, lat: 0, zoom: 1 };
		expect(projectFlat(180, 0, camera, viewport).x - projectFlat(-180, 0, camera, viewport).x).toBeCloseTo(940);
	});

	it('draws north up and scales with the zoom', () => {
		const point = projectFlat(1, 1, { lon: 0, lat: 0, zoom: 2 }, viewport);
		expect(point.x).toBeGreaterThan(500);
		expect(point.y).toBeLessThan(250);
		expect(point.x - 500).toBeCloseTo((2 * 940) / 360);
	});
});

describe('projectGlobe', () => {
	const center = { lon: 10, lat: 12 };

	it('puts the point the globe faces in the middle, fully in front', () => {
		const point = projectGlobe(10, 12, center, 200, viewport);
		expect(point.x).toBeCloseTo(500);
		expect(point.y).toBeCloseTo(250);
		expect(point.depth).toBeCloseTo(1);
	});

	it('puts the opposite side behind the globe', () => {
		expect(projectGlobe(-170, -12, center, 200, viewport).depth).toBeCloseTo(-1);
	});

	it('puts a point 90° east on the right rim', () => {
		const point = projectGlobe(100, 0, { lon: 10, lat: 0 }, 200, viewport);
		expect(point.x).toBeCloseTo(700);
		expect(point.depth).toBeCloseTo(0);
	});
});

describe('followCamera', () => {
	const target = { lon: 10, lat: -10, zoom: 16 };
	const still = { lon: 0, lat: 0, zoom: 0 };
	const run = (frames: number, frameMs = 16) => {
		let motion = { camera: { lon: 0, lat: 0, zoom: 1 }, velocity: still };
		const zooms = [];
		for (let i = 0; i < frames; i++) {
			motion = followCamera(motion, target, frameMs);
			zooms.push(motion.camera.zoom);
		}

		return { motion, zooms };
	};

	it('starts gently instead of jumping', () => {
		const { zooms } = run(3);
		expect(zooms[1] - zooms[0]).toBeGreaterThan(zooms[0] - 1);
	});

	it('arrives without overshooting', () => {
		const { motion, zooms } = run(240);
		expect(Math.max(...zooms)).toBeLessThanOrEqual(16.0001);
		expect(motion.camera.lon).toBeCloseTo(10, 2);
		expect(motion.camera.lat).toBeCloseTo(-10, 2);
		expect(motion.camera.zoom).toBeCloseTo(16, 2);
	});

	it('does not depend on the frame rate', () => {
		const fast = run(120, 8).motion.camera;
		const slow = run(32, 30).motion.camera;
		expect(fast.zoom).toBeCloseTo(slow.zoom, 0);
	});
});

describe('easeInOutCubic', () => {
	it('starts at 0, ends at 1 and is clamped outside', () => {
		expect([easeInOutCubic(-1), easeInOutCubic(0), easeInOutCubic(0.5), easeInOutCubic(1), easeInOutCubic(2)]).toEqual([
			0, 0, 0.5, 1, 1,
		]);
	});
});
