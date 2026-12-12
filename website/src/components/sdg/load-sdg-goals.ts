import { getProgramPortalSlug } from '@/components/storyblok/program/program.utils';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import {
	getPublicProgramFilterDataByPortalSlugsAction,
	getPublicProgramStatsByPortalSlugsAction,
} from '@/modules/programs/program.actions';
import { getFocusesAction, getProgramsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { getSdgGoalSummaries, getSdgTotals } from './sdg.utils';

export const loadSdgGoals = async (lang: WebsiteLanguage) => {
	const [focusesResult, programsResult] = await Promise.all([getFocusesAction(lang), getProgramsAction(lang)]);
	const programs = programsResult.success ? programsResult.data : [];
	const programPortalSlugs = [...new Set(programs.map((program) => getProgramPortalSlug(program.content)).filter(Boolean))];
	const [filterDataResult, statsResult] = await Promise.all([
		getPublicProgramFilterDataByPortalSlugsAction(programPortalSlugs),
		getPublicProgramStatsByPortalSlugsAction(programPortalSlugs),
	]);

	const statsByPortalSlug = statsResult.success ? statsResult.data : {};
	const goals = getSdgGoalSummaries({
		focuses: focusesResult.success ? focusesResult.data : [],
		programs,
		filterDataByPortalSlug: filterDataResult.success ? filterDataResult.data : {},
		statsByPortalSlug,
	});

	return { goals, totals: getSdgTotals(goals, statsByPortalSlug), statsByPortalSlug };
};
