import { getStoryblokFocusRegion } from './storyblok-image-focus';

describe('getStoryblokFocusRegion', () => {
	const anchor = { x: 0.5, y: 0.4 };

	it('puts an off-centre focus point at the anchor', () => {
		expect(getStoryblokFocusRegion('1015x820:1016x821', 2000, 1334, anchor)).toEqual({
			left: 30,
			top: 477,
			right: 2000,
			bottom: 1334,
			objectPosition: '50.00% 40.02%',
		});
	});

	it('keeps at least half of each side when the focus point is near an edge', () => {
		expect(getStoryblokFocusRegion('10x1300:11x1301', 2000, 1334, anchor)).toEqual({
			left: 0,
			top: 667,
			right: 1000,
			bottom: 1334,
			objectPosition: '1.00% 94.90%',
		});
	});

	it('keeps the rounded region inside the image', () => {
		expect(getStoryblokFocusRegion('1334x1334:1335x1335', 1335, 1335, anchor)).toEqual({
			left: 667,
			top: 667,
			right: 1335,
			bottom: 1335,
			objectPosition: '99.85% 99.85%',
		});
	});

	it('returns nothing without a usable focus point or image size', () => {
		expect(getStoryblokFocusRegion(null, 2000, 1334, anchor)).toBeNull();
		expect(getStoryblokFocusRegion('1015x820:1016x821', 0, 0, anchor)).toBeNull();
	});
});
