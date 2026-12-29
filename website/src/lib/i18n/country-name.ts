import type { CountryCode } from '@/generated/prisma/enums';
import { toCountryCode } from '@/lib/types/country';

// Satisfied by the translator of the `countries` namespace.
export type CountryTranslator = (code: CountryCode) => string;

// For arbitrary ISO-code input, such as lowercase codes from Storyblok; unknown codes are returned as they are.
export const translateCountryName = (tCountries: CountryTranslator, countryIsoCode: string): string => {
	const code = toCountryCode(countryIsoCode);

	return code ? tCountries(code) : countryIsoCode;
};
