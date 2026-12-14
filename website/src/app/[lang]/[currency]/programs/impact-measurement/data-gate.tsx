import { getSurveyImpactFilterOptions } from '@/modules/surveys/survey.cache';
import { type SurveyImpactFilters } from '@/modules/surveys/survey.types';
import { type ReactNode } from 'react';

type ImpactMeasurementDataGateProps = {
	scope: SurveyImpactFilters;
	children: ReactNode;
};

/** Renders its children only when the scope has survey data: on a public page no section beats empty charts. */
export const ImpactMeasurementDataGate = async ({ scope, children }: ImpactMeasurementDataGateProps) => {
	const filterOptionsResult = await getSurveyImpactFilterOptions(scope);

	// Every completed survey has a questionnaire. A failed lookup is left to the view, which reports it.
	return filterOptionsResult.success && filterOptionsResult.data.questionnaires.length === 0 ? null : children;
};
