import { keepOfferedFilters, toImpactEnumFilters, toImpactServiceFilters } from './filters.server';

jest.mock('@/generated/prisma/client', () => ({
	CountryCode: { SL: 'SL' },
	Gender: { female: 'female', male: 'male' },
	SurveyQuestionnaire: { onboarding: 'onboarding' },
}));

describe('impact measurement filter helpers', () => {
	it('maps query params to service filters', () => {
		expect(
			toImpactServiceFilters({
				country: 'SL,invalid',
				program: 'program-1',
				focus: 'focus-health, focus-poverty',
				questionnaire: 'onboarding,invalid',
				gender: 'female,unknown',
				age: 'youngAdults,unknown',
			}),
		).toEqual({
			countryIsoCodes: ['SL'],
			programIds: ['program-1'],
			focusIds: ['focus-health', 'focus-poverty'],
			questionnaires: ['onboarding'],
			recipientGenders: ['female'],
			recipientAgeGroups: ['youngAdults'],
		});
	});

	it('leaves out filters without a valid value', () => {
		expect(toImpactServiceFilters({ country: 'invalid', gender: '' })).toEqual({});
	});

	it('validates the filters with a fixed set of values', () => {
		expect(toImpactEnumFilters({ country: ['SL', 'XX'], gender: ['male', ''], age: [] })).toEqual({
			countryIsoCodes: ['SL'],
			recipientGenders: ['male'],
		});
	});

	describe('keepOfferedFilters', () => {
		const options = {
			countries: [{ value: 'SL', label: 'SL' }],
			programs: [{ value: 'program-1', label: 'Program one' }],
			focuses: [{ value: 'focus-1', label: 'health' }],
			questionnaires: [{ value: 'onboarding', label: 'onboarding' }],
		};

		it('keeps the values the panel offers', () => {
			const filters = toImpactServiceFilters({
				country: 'SL',
				program: 'program-1',
				focus: 'focus-1',
				questionnaire: 'onboarding',
				gender: 'female,male',
				age: 'youth',
			});

			expect(keepOfferedFilters(filters, options)).toEqual(filters);
		});

		it('drops values without an option, such as the params of another block on the page', () => {
			const filters = toImpactServiceFilters({ country: 'SL', program: 'program-1,program-gone', focus: 'health' });

			expect(keepOfferedFilters(filters, options)).toEqual({ countryIsoCodes: ['SL'], programIds: ['program-1'] });
		});

		it('drops genders and age groups outside the scope', () => {
			const filters = toImpactServiceFilters({ gender: 'female,male', age: 'youth' });

			expect(
				keepOfferedFilters(filters, options, { recipientGenders: ['female'], recipientAgeGroups: ['olderAdults'] }),
			).toEqual({ recipientGenders: ['female'] });
		});
	});
});
