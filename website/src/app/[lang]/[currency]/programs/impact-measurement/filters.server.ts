import { CountryCode, Gender, SurveyQuestionnaire } from '@/generated/prisma/client';
import { RECIPIENT_AGE_GROUPS, RecipientAgeGroup } from '@/modules/surveys/survey-age-groups.types';
import { type SurveyImpactFilterOptions, type SurveyImpactFilters } from '@/modules/surveys/survey.types';
import { ImpactFilterQueryParams, parseCsvParam } from './filters.constants';

export const isEnumValue = <T extends Record<string, string>>(enumObj: T, value: string): value is T[keyof T] =>
	Object.values(enumObj).includes(value);

type EnumFilterValues = {
	country?: string[];
	questionnaire?: string[];
	gender?: string[];
	age?: string[];
};

/** The filters with a fixed set of values; values outside it are dropped and a filter without a valid value is left out. */
export const toImpactEnumFilters = ({ country = [], questionnaire = [], gender = [], age = [] }: EnumFilterValues) => {
	const countryIsoCodes = country.filter((value): value is CountryCode => isEnumValue(CountryCode, value));
	const questionnaires = questionnaire.filter((value): value is SurveyQuestionnaire =>
		isEnumValue(SurveyQuestionnaire, value),
	);
	const recipientGenders = gender.filter((value): value is Gender => value === Gender.male || value === Gender.female);
	const recipientAgeGroups = age.filter((value): value is RecipientAgeGroup =>
		RECIPIENT_AGE_GROUPS.some((group) => group === value),
	);

	return {
		...(countryIsoCodes.length > 0 ? { countryIsoCodes } : {}),
		...(questionnaires.length > 0 ? { questionnaires } : {}),
		...(recipientGenders.length > 0 ? { recipientGenders } : {}),
		...(recipientAgeGroups.length > 0 ? { recipientAgeGroups } : {}),
	} satisfies SurveyImpactFilters;
};

export const toImpactServiceFilters = (searchParams: ImpactFilterQueryParams): SurveyImpactFilters => {
	const focusIds = parseCsvParam(searchParams.focus);
	const programIds = parseCsvParam(searchParams.program);

	return {
		...toImpactEnumFilters({
			country: parseCsvParam(searchParams.country),
			questionnaire: parseCsvParam(searchParams.questionnaire),
			gender: parseCsvParam(searchParams.gender),
			age: parseCsvParam(searchParams.age),
		}),
		...(focusIds.length > 0 ? { focusIds } : {}),
		...(programIds.length > 0 ? { programIds } : {}),
	};
};

const offeredOnly = <T extends string>(values: T[] | undefined, offered: string[] | undefined): T[] =>
	(values ?? []).filter((value) => offered === undefined || offered.includes(value));

/**
 * Drops the values the filter panel does not offer. The URL is shared with the rest of the page, so it can hold
 * another block's params or a value outside the scope, which would otherwise leave the charts empty.
 */
export const keepOfferedFilters = (
	filters: SurveyImpactFilters,
	options: SurveyImpactFilterOptions,
	scope?: SurveyImpactFilters,
): SurveyImpactFilters => {
	const values = (offered: { value: string }[]) => offered.map((option) => option.value);
	const countryIsoCodes = offeredOnly(filters.countryIsoCodes, values(options.countries));
	const programIds = offeredOnly(filters.programIds, values(options.programs));
	const focusIds = offeredOnly(filters.focusIds, values(options.focuses));
	const questionnaires = offeredOnly(filters.questionnaires, values(options.questionnaires));
	const recipientGenders = offeredOnly(filters.recipientGenders, scope?.recipientGenders);
	const recipientAgeGroups = offeredOnly(filters.recipientAgeGroups, scope?.recipientAgeGroups);

	return {
		...(countryIsoCodes.length > 0 ? { countryIsoCodes } : {}),
		...(programIds.length > 0 ? { programIds } : {}),
		...(focusIds.length > 0 ? { focusIds } : {}),
		...(questionnaires.length > 0 ? { questionnaires } : {}),
		...(recipientGenders.length > 0 ? { recipientGenders } : {}),
		...(recipientAgeGroups.length > 0 ? { recipientAgeGroups } : {}),
	};
};
