import { toImpactServiceFilters } from './filters.server';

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
});
