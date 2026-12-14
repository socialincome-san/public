import { type CountryCode } from '@/generated/prisma/enums';
import { formatNumberLocale } from '@/lib/utils/string-utils';
import type { CountryStatisticFormat, CountryStatisticKey } from '@/modules/countries/country.types';

export const MAX_COMPARISON_COUNTRIES = 2;
export const FALLBACK_VISITOR_COUNTRY_CODE: CountryCode = 'CH';
export const FALLBACK_DONOR_COUNTRY_CODES: readonly CountryCode[] = ['CH', 'DE', 'AT', 'GB', 'US'];

export type CountryOption = {
	code: CountryCode;
	name: string;
};

export type CountryStatisticValues = Record<CountryStatisticKey, number | null>;

export const resolveInitialComparisonCodes = (
	programCountryCode: CountryCode,
	visitorCountryCode: CountryCode,
): CountryCode[] => (visitorCountryCode === programCountryCode ? [] : [visitorCountryCode]);

export const addComparisonCountry = (
	comparisonCodes: readonly CountryCode[],
	nextCode: CountryCode,
	programCountryCode: CountryCode,
): CountryCode[] => {
	if (
		nextCode === programCountryCode ||
		comparisonCodes.includes(nextCode) ||
		comparisonCodes.length >= MAX_COMPARISON_COUNTRIES
	) {
		return [...comparisonCodes];
	}

	return [...comparisonCodes, nextCode];
};

export const removeComparisonCountry = (comparisonCodes: readonly CountryCode[], targetCode: CountryCode): CountryCode[] =>
	comparisonCodes.filter((code) => code !== targetCode);

export const replaceMobileComparisonCountry = (
	comparisonCodes: readonly CountryCode[],
	nextCode: CountryCode,
	programCountryCode: CountryCode,
): CountryCode[] => {
	if (nextCode === programCountryCode) {
		return [...comparisonCodes];
	}

	return [nextCode, ...comparisonCodes.slice(1).filter((code) => code !== nextCode)];
};

export const buildCountryPickerGroups = ({
	allOptions,
	excludedCodes,
	programCountryCodes,
	donorCountryCodes,
}: {
	allOptions: readonly CountryOption[];
	excludedCodes: readonly CountryCode[];
	programCountryCodes: readonly CountryCode[];
	donorCountryCodes: readonly CountryCode[];
}) => {
	const excluded = new Set<CountryCode>(excludedCodes);
	const optionByCode = new Map(allOptions.map((option) => [option.code, option]));

	const whereWeWork: CountryOption[] = [];
	const used = new Set<CountryCode>(excluded);

	for (const code of programCountryCodes) {
		if (used.has(code)) {
			continue;
		}
		const option = optionByCode.get(code);
		if (option) {
			whereWeWork.push(option);
			used.add(code);
		}
	}

	const whereDonorsLive: CountryOption[] = [];
	for (const code of donorCountryCodes) {
		if (used.has(code)) {
			continue;
		}
		const option = optionByCode.get(code);
		if (option) {
			whereDonorsLive.push(option);
			used.add(code);
		}
	}

	const otherCountries = allOptions.filter((option) => !used.has(option.code));

	return {
		whereWeWork,
		whereDonorsLive,
		otherCountries,
	};
};

export const formatCountryStatisticValue = (
	value: number | null,
	format: CountryStatisticFormat,
	locale: string,
	yearsLabel: string,
	noDataLabel: string,
): string => {
	if (value === null) {
		return noDataLabel;
	}

	switch (format) {
		case 'percentage':
			return `${formatNumberLocale(value, locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%`;
		case 'years':
			return `${formatNumberLocale(value, locale, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} ${yearsLabel}`;
		case 'number':
		default:
			return formatNumberLocale(value, locale, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
	}
};
