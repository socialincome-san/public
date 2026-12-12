import type { FocusStory } from '@/components/storyblok/focus/focus.types';
import type { ProgramStory } from '@/components/storyblok/program/program.types';
import { getProgramPortalSlug } from '@/components/storyblok/program/program.utils';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getWebsitePublicPath } from '@/lib/storyblok/storyblok-paths';
import type { PublicProgramFilterDataMap, PublicProgramStatsMap } from '@/modules/programs/program.types';
import { isSdgGoal, SDG_GOALS, type SdgGoal } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import { SDG_PATH_SEGMENT, SDG_SLUG_REGEX } from './sdg-slug';

// One target per goal, numbered as by the United Nations: the one a monthly income works towards most directly
export const SDG_TARGETS: Record<SdgGoal, string> = {
	1: '1.3',
	2: '2.1',
	3: '3.8',
	4: '4.4',
	5: '5.a',
	6: '6.1',
	7: '7.1',
	8: '8.3',
	9: '9.3',
	10: '10.2',
	11: '11.5',
	12: '12.3',
	13: '13.1',
	14: '14.b',
	15: '15.3',
	16: '16.1',
	17: '17.3',
};

export const getSdgSlug = (goal: SdgGoal) => `${SDG_PATH_SEGMENT}${goal}`;

export const parseSdgSlug = (slug: string): SdgGoal | undefined => {
	const goal = Number(SDG_SLUG_REGEX.exec(slug)?.[1]);

	return isSdgGoal(goal) ? goal : undefined;
};

export const getSdgPathTail = (goal?: SdgGoal) => (goal ? `${SDG_PATH_SEGMENT}/${getSdgSlug(goal)}` : SDG_PATH_SEGMENT);

export const getSdgPath = (lang: WebsiteLanguage, currency: WebsiteCurrency, goal?: SdgGoal) =>
	getWebsitePublicPath(lang, currency, getSdgPathTail(goal));

// The United Nations publish the goals in English and French only
export const getUnSdgUrl = (lang: WebsiteLanguage, goal?: SdgGoal) =>
	`https://sdgs.un.org/${lang === 'fr' ? 'fr/' : ''}goals${goal ? `/goal${goal}` : ''}`;

// The last goal leads back to the first, and the other way round
export const getNeighborGoals = (goal: SdgGoal) => {
	const index = SDG_GOALS.indexOf(goal);

	return {
		previous: SDG_GOALS[(index - 1 + SDG_GOALS.length) % SDG_GOALS.length],
		next: SDG_GOALS[(index + 1) % SDG_GOALS.length],
	};
};

// Storyblok stores the goals of a focus as numbers or strings, in any order
export const toSdgGoals = (values: (number | string)[] | undefined): SdgGoal[] =>
	[...new Set((values ?? []).map((value) => Number(String(value).trim())).filter(isSdgGoal))].sort((a, b) => a - b);

export type SdgGoalSummary = {
	goal: SdgGoal;
	focuses: FocusStory[];
	// Portal slugs of the focuses above that have a public program
	focusSlugsWithPrograms: Set<string>;
	programs: ProgramStory[];
	recipientsCount: number;
};

type SdgGoalSummaryInput = {
	focuses: FocusStory[];
	programs: ProgramStory[];
	filterDataByPortalSlug: PublicProgramFilterDataMap;
	statsByPortalSlug: PublicProgramStatsMap;
};

const sumRecipients = (programs: ProgramStory[], statsByPortalSlug: PublicProgramStatsMap) =>
	programs.reduce(
		(sum, program) => sum + (statsByPortalSlug[getProgramPortalSlug(program.content)]?.recipientsCount ?? 0),
		0,
	);

/** Links every goal to the focuses that name it, and to the programs that target one of those focuses. */
export const getSdgGoalSummaries = ({
	focuses,
	programs,
	filterDataByPortalSlug,
	statsByPortalSlug,
}: SdgGoalSummaryInput): SdgGoalSummary[] =>
	SDG_GOALS.map((goal) => {
		const goalFocuses = focuses.filter((focus) => toSdgGoals(focus.content.sdgs).includes(goal));
		const focusSlugs = new Set(goalFocuses.map((focus) => focus.content.portalSlug.trim()).filter(Boolean));
		const focusSlugsWithPrograms = new Set<string>();
		const goalPrograms = programs.filter((program) => {
			const targetFocusSlugs = (filterDataByPortalSlug[getProgramPortalSlug(program.content)]?.focuses ?? [])
				.map(({ slug }) => slug)
				.filter((slug) => focusSlugs.has(slug));
			targetFocusSlugs.forEach((slug) => focusSlugsWithPrograms.add(slug));

			return targetFocusSlugs.length > 0;
		});

		return {
			goal,
			focuses: goalFocuses,
			focusSlugsWithPrograms,
			programs: goalPrograms,
			recipientsCount: sumRecipients(goalPrograms, statsByPortalSlug),
		};
	});

/** What all goals together are linked to, each focus and program counted once. */
export const getSdgTotals = (summaries: SdgGoalSummary[], statsByPortalSlug: PublicProgramStatsMap) => {
	const focusUuids = new Set(summaries.flatMap(({ focuses }) => focuses.map((focus) => focus.uuid)));
	const programs = [
		...new Map(summaries.flatMap(({ programs }) => programs.map((program) => [program.uuid, program] as const))).values(),
	];

	return {
		goalsCount: summaries.filter(({ focuses }) => focuses.length > 0).length,
		focusesCount: focusUuids.size,
		programsCount: programs.length,
		recipientsCount: sumRecipients(programs, statsByPortalSlug),
	};
};
