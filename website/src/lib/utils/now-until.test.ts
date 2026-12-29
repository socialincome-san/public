import { clockLifeSeconds } from './now-until';

const ms = (iso: string) => Date.parse(iso);

describe('clockLifeSeconds', () => {
	// 12:00 in Zurich on 12 June 2027
	const noon = ms('2027-06-12T10:00:00Z');

	it('lasts half the time until the next moment still ahead', () => {
		expect(
			clockLifeSeconds(noon, [ms('2027-06-12T09:00:00Z'), ms('2027-06-12T14:00:00Z'), ms('2027-06-13T14:00:00Z')]),
		).toBe(2 * 60 * 60);
	});

	it('lasts half the time until midnight in Zurich at the latest', () => {
		expect(clockLifeSeconds(noon, [])).toBe(6 * 60 * 60);
		expect(clockLifeSeconds(noon, [ms('2027-07-01T10:00:00Z')])).toBe(6 * 60 * 60);
	});

	it('never lasts under five minutes, so the page that reads it stays prerendered', () => {
		expect(clockLifeSeconds(noon, [noon + 20_000])).toBe(300);
	});
});
