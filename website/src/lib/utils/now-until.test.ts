import { secondsUntilNext } from './now-until';

const ms = (iso: string) => Date.parse(iso);

describe('secondsUntilNext', () => {
	// 12:00 in Zurich on 12 June 2027
	const noon = ms('2027-06-12T10:00:00Z');

	it('lasts until the next moment still ahead', () => {
		expect(
			secondsUntilNext(noon, [ms('2027-06-12T09:00:00Z'), ms('2027-06-12T14:00:00Z'), ms('2027-06-13T14:00:00Z')]),
		).toBe(4 * 60 * 60);
	});

	it('lasts until midnight in Zurich at the latest', () => {
		expect(secondsUntilNext(noon, [])).toBe(12 * 60 * 60);
		expect(secondsUntilNext(noon, [ms('2027-07-01T10:00:00Z')])).toBe(12 * 60 * 60);
	});

	it('never lasts under five minutes, so the page that reads it stays prerendered', () => {
		expect(secondsUntilNext(noon, [noon + 20_000])).toBe(300);
	});
});
