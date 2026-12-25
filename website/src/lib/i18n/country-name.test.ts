import type { CountryCode } from '@/generated/prisma/enums';
import { translateCountryName } from './country-name';
import german from './locales/de/countries.json';

const tCountries = (code: CountryCode) => german[code];

test.each([
	['CH', 'Schweiz'],
	['ch', 'Schweiz'],
	['-', '-'],
	['unknown', 'unknown'],
	['', ''],
])('translates %j to %j', (isoCode, expected) => {
	expect(translateCountryName(tCountries, isoCode)).toBe(expected);
});
