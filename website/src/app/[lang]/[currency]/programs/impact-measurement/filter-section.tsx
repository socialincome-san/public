import type { FocusStory } from '@/components/storyblok/focus/focus.types';
import { Gender, SurveyQuestionnaire } from '@/generated/prisma/client';
import { isMessageKey } from '@/lib/i18n/message-keys';
import { getFocuses } from '@/modules/storyblok-content/storyblok-content.cache';
import { RECIPIENT_AGE_GROUPS } from '@/modules/surveys/survey-age-groups.types';
import { getSurveyImpactFilterOptions } from '@/modules/surveys/survey.cache';
import { getMessages, getTranslations } from 'next-intl/server';
import { questionnaireLabelKeys } from './config';
import { FilterPanel, type FilterPanelFilter } from './filter-panel';
import { IMPACT_FILTER_QUERY_KEYS } from './filters.constants';
import { isEnumValue } from './filters.server';

type ImpactMeasurementFilterSectionProps = {
	lang: string;
};

const getFocusTitleBySlug = (focuses: FocusStory[]) => {
	const focusTitleBySlug = new Map<string, string>();

	focuses.forEach((focus) => {
		const slug = focus.content.portalSlug?.trim();
		const title = focus.content.title?.trim();

		if (slug && title) {
			focusTitleBySlug.set(slug, title);
		}
	});

	return focusTitleBySlug;
};

export const ImpactMeasurementFilterSection = async ({ lang }: ImpactMeasurementFilterSectionProps) => {
	const [t, tCountries, messages, filterOptionsResult, storyblokFocusesResult] = await Promise.all([
		getTranslations('website-survey'),
		getTranslations('countries'),
		getMessages(),
		getSurveyImpactFilterOptions(),
		getFocuses(lang),
	]);
	const filterOptions = filterOptionsResult.success
		? filterOptionsResult.data
		: { countries: [], focuses: [], programs: [], questionnaires: [] };
	const storyblokFocuses = (storyblokFocusesResult.success ? storyblokFocusesResult.data : []) as FocusStory[];
	const focusTitleBySlug = getFocusTitleBySlug(storyblokFocuses);

	const countryOptions = filterOptions.countries.map((country) => ({
		value: country.value,
		label: isMessageKey(messages, 'countries', country.value) ? tCountries(country.value) : country.label,
	}));
	const focusOptions = filterOptions.focuses.map((focus) => ({
		value: focus.value,
		label: focusTitleBySlug.get(focus.label) ?? focus.label,
	}));
	const questionnaireOptions = filterOptions.questionnaires.map((questionnaire) => ({
		value: questionnaire.value,
		label: t(
			isEnumValue(SurveyQuestionnaire, questionnaire.value)
				? questionnaireLabelKeys[questionnaire.value]
				: 'survey.impactMeasurement.questionnaires.fallback',
		),
	}));
	const genderOptions = [Gender.male, Gender.female].map((gender) => ({
		value: gender,
		label: t(`survey.impactMeasurement.recipientsFilter.gender.${gender}`),
	}));
	const ageOptions = RECIPIENT_AGE_GROUPS.map((ageGroup) => ({
		value: ageGroup,
		label: t(`survey.impactMeasurement.recipientsFilter.age.${ageGroup}`),
	}));

	const filters: FilterPanelFilter[] = [
		{
			key: IMPACT_FILTER_QUERY_KEYS.country,
			label: t('survey.impactMeasurement.countryHeading'),
			options: countryOptions,
			allLabel: t('survey.impactMeasurement.filters.allCountries', { count: countryOptions.length }),
		},
		{
			key: IMPACT_FILTER_QUERY_KEYS.program,
			label: t('survey.impactMeasurement.filters.program'),
			options: filterOptions.programs,
			allLabel: t('survey.impactMeasurement.filters.allPrograms', { count: filterOptions.programs.length }),
		},
		{
			key: IMPACT_FILTER_QUERY_KEYS.focus,
			label: t('survey.impactMeasurement.filters.focus'),
			options: focusOptions,
			allLabel: t('survey.impactMeasurement.filters.allFocuses', { count: focusOptions.length }),
		},
		{
			key: IMPACT_FILTER_QUERY_KEYS.questionnaire,
			label: t('survey.impactMeasurement.filters.survey'),
			options: questionnaireOptions,
			allLabel: t('survey.impactMeasurement.filters.allSurveys', { count: questionnaireOptions.length }),
		},
		{
			key: IMPACT_FILTER_QUERY_KEYS.gender,
			label: t('survey.impactMeasurement.genderHeading'),
			options: genderOptions,
			allLabel: t('survey.impactMeasurement.filters.allGenders', { count: genderOptions.length }),
		},
		{
			key: IMPACT_FILTER_QUERY_KEYS.age,
			label: t('survey.impactMeasurement.filters.ageGroup'),
			options: ageOptions,
			allLabel: t('survey.impactMeasurement.filters.allAges', { count: ageOptions.length }),
		},
	];

	return <FilterPanel filters={filters} />;
};
