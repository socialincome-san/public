import { getProgramPortalSlug } from '@/components/storyblok/program/program.utils';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import type { Result } from '@/lib/result';
import {
	getPublicProgramFilterDataByPortalSlugsAction,
	getPublicProgramStatsByPortalSlugsAction,
} from '@/modules/programs/program.actions';
import { getFocusesAction, getProgramsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { getSdgGoalSummaries, getSdgTotals } from './sdg.utils';

// Every section of the SDG pages derives from these requests, so a failed one shows the error page instead of goals
// without focus areas, programs or recipients
const getDataOrThrow = <T>(result: Result<T>) => {
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

export const loadSdgGoals = async (lang: WebsiteLanguage) => {
	const [focusesResult, programsResult] = await Promise.all([getFocusesAction(lang), getProgramsAction(lang)]);
	const programs = getDataOrThrow(programsResult);
	const programPortalSlugs = [...new Set(programs.map((program) => getProgramPortalSlug(program.content)).filter(Boolean))];
	const [filterDataResult, statsResult] = await Promise.all([
		getPublicProgramFilterDataByPortalSlugsAction(programPortalSlugs),
		getPublicProgramStatsByPortalSlugsAction(programPortalSlugs),
	]);

	const statsByPortalSlug = getDataOrThrow(statsResult);
	const goals = getSdgGoalSummaries({
		focuses: getDataOrThrow(focusesResult),
		programs,
		filterDataByPortalSlug: getDataOrThrow(filterDataResult),
		statsByPortalSlug,
	});

	return { goals, totals: getSdgTotals(goals, statsByPortalSlug), statsByPortalSlug };
};
