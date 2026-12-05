import {
	addComparisonCountry,
	buildCountryPickerGroups,
	formatCountryStatisticValue,
	removeComparisonCountry,
	replaceMobileComparisonCountry,
	resolveInitialComparisonCodes,
	type CountryOption,
} from './country-statistics.utils';

describe('country-statistics utils', () => {
	test('suppresses self-comparison when visitor country matches program country', () => {
		expect(resolveInitialComparisonCodes('SL', 'SL')).toEqual([]);
		expect(resolveInitialComparisonCodes('SL', 'CH')).toEqual(['CH']);
	});

	test('appends added countries on the right up to 2 comparison columns without reordering', () => {
		const initial = resolveInitialComparisonCodes('SL', 'CH');
		expect(addComparisonCountry(initial, 'SL', 'SL')).toEqual(['CH']);
		expect(addComparisonCountry(initial, 'CH', 'SL')).toEqual(['CH']);

		const withTwo = addComparisonCountry(initial, 'LR', 'SL');
		expect(withTwo).toEqual(['CH', 'LR']);

		// Capped at 3 total countries (1 program + 2 comparison)
		expect(addComparisonCountry(withTwo, 'GH', 'SL')).toEqual(['CH', 'LR']);
	});

	test('removes added countries while preserving order of remaining ones', () => {
		expect(removeComparisonCountry(['CH', 'LR'], 'CH')).toEqual(['LR']);
		expect(removeComparisonCountry(['LR'], 'LR')).toEqual([]);
	});

	test('replaces the second column on mobile without adding a third', () => {
		expect(replaceMobileComparisonCountry(['CH'], 'LR', 'SL')).toEqual(['LR']);
		expect(replaceMobileComparisonCountry([], 'GH', 'SL')).toEqual(['GH']);
		expect(replaceMobileComparisonCountry(['CH', 'LR'], 'LR', 'SL')).toEqual(['LR']);
		expect(replaceMobileComparisonCountry(['CH'], 'SL', 'SL')).toEqual(['CH']);
	});

	test('builds picker groups excluding visible countries and avoiding duplicates across groups', () => {
		const allOptions: CountryOption[] = [
			{ code: 'AT', name: 'Austria' },
			{ code: 'CH', name: 'Switzerland' },
			{ code: 'DE', name: 'Germany' },
			{ code: 'GH', name: 'Ghana' },
			{ code: 'KE', name: 'Kenya' },
			{ code: 'LR', name: 'Liberia' },
			{ code: 'SL', name: 'Sierra Leone' },
		];

		const groups = buildCountryPickerGroups({
			allOptions,
			excludedCodes: ['SL', 'CH'],
			programCountryCodes: ['SL', 'LR', 'GH'],
			donorCountryCodes: ['CH', 'DE', 'AT', 'GH'],
		});

		expect(groups.whereWeWork).toEqual([
			{ code: 'LR', name: 'Liberia' },
			{ code: 'GH', name: 'Ghana' },
		]);
		expect(groups.whereDonorsLive).toEqual([
			{ code: 'DE', name: 'Germany' },
			{ code: 'AT', name: 'Austria' },
		]);
		expect(groups.otherCountries).toEqual([{ code: 'KE', name: 'Kenya' }]);
	});

	test('formats values and shows No data when a statistic is missing', () => {
		expect(formatCountryStatisticValue(null, 'percentage', 'en', 'Years', 'No data')).toBe('No data');
		expect(formatCountryStatisticValue(8_819_794, 'number', 'en', 'Years', 'No data')).toBe('8,819,794');
		expect(formatCountryStatisticValue(2.04, 'percentage', 'en', 'Years', 'No data')).toBe('2.04%');
		expect(formatCountryStatisticValue(62, 'years', 'en', 'Years', 'No data')).toBe('62 Years');
	});
});
