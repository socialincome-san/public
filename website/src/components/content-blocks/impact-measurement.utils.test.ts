import {
	type Country,
	type Focus,
	type ImpactMeasurement,
	type Program,
} from '@/generated/storyblok/types/109655/storyblok-components';
import { assetFixture, createStoryFixture, richTextFixture } from '@/lib/storyblok/story-fixture';
import { toImpactMeasurementScope } from './impact-measurement.utils';

jest.mock('@/generated/prisma/client', () => ({
	CountryCode: { SL: 'SL', GH: 'GH' },
	Gender: { female: 'female', male: 'male' },
	SurveyQuestionnaire: { onboarding: 'onboarding', checkin: 'checkin' },
}));

const country = (uuid: string, isoCode: string) =>
	createStoryFixture<Country>({
		uuid,
		content: {
			isoCode,
			title: uuid,
			description: richTextFixture,
			heroImage: assetFixture,
			component: 'Country',
			_uid: uuid,
		},
	});

const program = (uuid: string, portalSlug: string) =>
	createStoryFixture<Program>({
		uuid,
		content: {
			portalSlug,
			title: uuid,
			description: '',
			primaryImage: assetFixture,
			secondaryImage: assetFixture,
			tertiaryImage: assetFixture,
			fourthImage: assetFixture,
			component: 'program',
			_uid: uuid,
		},
	});

const focus = (uuid: string, portalSlug: string) =>
	createStoryFixture<Focus>({ uuid, content: { portalSlug, title: uuid, component: 'Focus', _uid: uuid } });

const stories = {
	countries: [country('country-sl', 'sl'), country('country-gh', 'GH')],
	programs: [program('program-1', ' first-program ')],
	focuses: [focus('focus-health', 'health')],
};

const blok = (fields: Partial<ImpactMeasurement>): ImpactMeasurement => ({
	component: 'impactMeasurement',
	_uid: 'uid',
	...fields,
});

describe('toImpactMeasurementScope', () => {
	it('has no scope without a selection', () => {
		expect(toImpactMeasurementScope(blok({ filterCountries: [], filterGenders: [] }), stories)).toEqual({});
	});

	it('maps every filter field to the survey scope', () => {
		expect(
			toImpactMeasurementScope(
				blok({
					filterCountries: ['country-sl', 'country-gh'],
					filterPrograms: ['program-1'],
					filterFocuses: ['focus-health'],
					filterSurveys: ['onboarding', 'checkin'],
					filterGenders: ['female'],
					filterAgeGroups: ['youth', 'olderAdults'],
				}),
				stories,
			),
		).toEqual({
			countryIsoCodes: ['SL', 'GH'],
			programSlugs: ['first-program'],
			focusSlugs: ['health'],
			questionnaires: ['onboarding', 'checkin'],
			recipientGenders: ['female'],
			recipientAgeGroups: ['youth', 'olderAdults'],
		});
	});

	it('uses stories that Storyblok already resolved', () => {
		expect(toImpactMeasurementScope(blok({ filterFocuses: [focus('focus-other', 'education')] }), stories)).toEqual({
			focusSlugs: ['education'],
		});
	});

	it('keeps the part of a selection that still resolves', () => {
		expect(toImpactMeasurementScope(blok({ filterCountries: ['country-sl', 'country-unpublished'] }), stories)).toEqual({
			countryIsoCodes: ['SL'],
		});
	});

	it.each<Partial<ImpactMeasurement>>([
		{ filterCountries: ['country-unpublished'] },
		{ filterPrograms: ['program-unpublished'] },
		{ filterFocuses: ['focus-unpublished'], filterGenders: ['female'] },
	])('has no scope at all when a selection resolves to nothing: %j', (fields) => {
		expect(toImpactMeasurementScope(blok(fields), stories)).toBeNull();
	});
});
