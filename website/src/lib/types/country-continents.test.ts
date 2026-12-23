import type { CountryCode } from '@/generated/prisma/enums';
import { COUNTRY_CONTINENTS, type Continent } from './country-continents';

test.each<[CountryCode, Continent]>([
	['SL', 'africa'],
	['EG', 'africa'],
	['AQ', 'antarctica'],
	['TR', 'asia'],
	['RU', 'europe'],
	['MX', 'north-america'],
	['AU', 'oceania'],
	['BR', 'south-america'],
])('puts %s in %s', (code, continent) => {
	expect(COUNTRY_CONTINENTS[code]).toBe(continent);
});

// The 54 African states, and six territories the UN geoscheme counts as part of Africa
test('counts 60 countries and territories in Africa', () => {
	const african = Object.entries(COUNTRY_CONTINENTS).flatMap(([code, continent]) => (continent === 'africa' ? [code] : []));

	expect(african).toHaveLength(60);
	expect(african).toEqual(expect.arrayContaining(['EH', 'IO', 'RE', 'SH', 'TF', 'YT']));
});
