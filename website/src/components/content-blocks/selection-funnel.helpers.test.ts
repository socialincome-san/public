import { pickCommunityCount, pickCount } from './selection-funnel.helpers';

describe('selection funnel counts', () => {
	it('preserves a successfully loaded zero instead of using the editor fallback', () => {
		expect(pickCount(0, '12')).toBe(0);
	});

	it('uses the editor fallback when the live count is unavailable', () => {
		expect(pickCount(null, '12')).toBe(12);
		expect(pickCount(undefined, '12')).toBe(12);
	});

	it('preserves a zero partner count when deriving the community count', () => {
		expect(pickCommunityCount(0, '9')).toBe(0);
	});

	it('uses the community fallback when the partner count is unavailable', () => {
		expect(pickCommunityCount(null, '9')).toBe(9);
	});
});
