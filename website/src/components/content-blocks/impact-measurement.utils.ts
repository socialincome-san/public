import { toImpactEnumFilters } from '@/app/[lang]/[currency]/programs/impact-measurement/filters.server';
import { resolveSelectedStories } from '@/components/content-blocks/overview-grid.utils';
import {
	type Country,
	type Focus,
	type ImpactMeasurement,
	type Program,
} from '@/generated/storyblok/types/109655/storyblok-components';
import { getProgramPortalSlug } from '@/lib/storyblok/program-story';
import { type SurveyImpactFilters } from '@/modules/surveys/survey.types';
import { type ISbStoryData } from '@storyblok/js';

type ScopeStories = {
	countries: ISbStoryData<Country>[];
	programs: ISbStoryData<Program>[];
	focuses: ISbStoryData<Focus>[];
};

/**
 * The block's filter fields as a scope for the survey data. `null` when a field has a selection but none of it
 * resolves (an unpublished story, a value the code no longer knows): showing all data instead would show more
 * than the editor chose.
 */
export const toImpactMeasurementScope = (blok: ImpactMeasurement, stories: ScopeStories): SurveyImpactFilters | null => {
	const programSlugs = resolveSelectedStories(blok.filterPrograms, stories.programs)
		.map((program) => getProgramPortalSlug(program.content))
		.filter(Boolean);
	const focusSlugs = resolveSelectedStories(blok.filterFocuses, stories.focuses).flatMap(
		(focus) => focus.content.portalSlug?.trim() || [],
	);
	const scope: SurveyImpactFilters = {
		...toImpactEnumFilters({
			country: resolveSelectedStories(blok.filterCountries, stories.countries).flatMap(
				(country) => country.content.isoCode?.toString().trim().toUpperCase() || [],
			),
			questionnaire: blok.filterSurveys,
			gender: blok.filterGenders,
			age: blok.filterAgeGroups,
		}),
		...(programSlugs.length > 0 ? { programSlugs } : {}),
		...(focusSlugs.length > 0 ? { focusSlugs } : {}),
	};
	const selections: [unknown[] | undefined, unknown[] | undefined][] = [
		[blok.filterCountries, scope.countryIsoCodes],
		[blok.filterPrograms, scope.programSlugs],
		[blok.filterFocuses, scope.focusSlugs],
		[blok.filterSurveys, scope.questionnaires],
		[blok.filterGenders, scope.recipientGenders],
		[blok.filterAgeGroups, scope.recipientAgeGroups],
	];

	return selections.some(([selected, resolved]) => selected?.length && !resolved) ? null : scope;
};
