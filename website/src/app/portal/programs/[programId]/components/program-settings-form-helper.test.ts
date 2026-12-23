import { buildCountryOptions } from './program-settings-form-helper';

const sierraLeone = { id: 'country-sl', country: { isoCode: 'SL', currency: 'SLE' } } as const;
const switzerland = { countryId: 'country-ch', country: { isoCode: 'CH', currency: 'CHF' } } as const;

test('keeps the country of the program when programs can no longer be started there', () => {
	expect(buildCountryOptions([sierraLeone], switzerland)).toEqual([
		{ id: 'country-ch', label: 'Switzerland (CHF)' },
		{ id: 'country-sl', label: 'Sierra Leone (SLE)' },
	]);
});

test('lists the country of the program once', () => {
	expect(buildCountryOptions([sierraLeone], { countryId: 'country-sl', country: sierraLeone.country })).toEqual([
		{ id: 'country-sl', label: 'Sierra Leone (SLE)' },
	]);
});
