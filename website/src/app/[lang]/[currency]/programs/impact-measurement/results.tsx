import { getSurveyImpactMeasurements } from '@/modules/surveys/survey.cache';
import { type SurveyImpactFilters } from '@/modules/surveys/survey.types';
import { followUpConfigs, highlightedQuestionOrder, questionTypeLabelKeys } from './config';
import { renderFollowUpSections } from './follow-ups';
import { ImpactMeasurementQuestionCard } from './question-card';

type ImpactMeasurementResultsProps = {
	filters: SurveyImpactFilters;
	scope?: SurveyImpactFilters;
};

export const ImpactMeasurementResults = async ({ filters, scope }: ImpactMeasurementResultsProps) => {
	const impactResult = await getSurveyImpactMeasurements(filters, scope);

	if (!impactResult.success) {
		return null;
	}

	const questionsByName = new Map(impactResult.data.questions.map((question) => [question.name, question]));
	const followUpQuestionNames = new Set(
		Object.values(followUpConfigs)
			.flat()
			.map((followUp) => followUp.childName),
	);
	const orderedQuestions = [
		...highlightedQuestionOrder
			.map((questionName) => questionsByName.get(questionName))
			.filter((question): question is NonNullable<typeof question> => Boolean(question)),
		...impactResult.data.questions.filter(
			(question) => !highlightedQuestionOrder.includes(question.name) && !followUpQuestionNames.has(question.name),
		),
	];

	return (
		<div className="space-y-10">
			{await Promise.all(
				orderedQuestions.map(async (question, index) => (
					<ImpactMeasurementQuestionCard
						key={question.name}
						question={question}
						index={index}
						questionTypeLabelKey={
							questionTypeLabelKeys[question.inputType] ?? 'survey.impactMeasurement.questionTypes.fallback'
						}
						followUpSections={await renderFollowUpSections({
							question,
							questionsByName,
							followUpConfigs,
						})}
					/>
				)),
			)}
		</div>
	);
};
