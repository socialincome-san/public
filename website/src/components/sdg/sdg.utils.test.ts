import type { FocusStory } from '@/components/storyblok/focus/focus.types';
import type { ProgramStory } from '@/components/storyblok/program/program.types';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { PublicProgramFilterDataMap, PublicProgramStatsMap } from '@/modules/programs/program.types';
import {
	getNeighborGoals,
	getSdgGoalSummaries,
	getSdgPathTail,
	getSdgSlug,
	getSdgTotals,
	getUnSdgUrl,
	parseSdgSlug,
	toSdgGoals,
} from './sdg.utils';

const createFocus = (portalSlug: string, sdgs: (number | string)[]): FocusStory =>
	createStoryFixture({
		uuid: portalSlug,
		slug: portalSlug,
		full_slug: `pages/focuses/${portalSlug}`,
		content: { component: 'Focus', _uid: portalSlug, portalSlug, title: portalSlug, text: '', sdgs },
	});

const createProgram = (portalSlug: string): ProgramStory =>
	createStoryFixture({
		uuid: portalSlug,
		slug: portalSlug,
		content: {
			component: 'program',
			_uid: portalSlug,
			portalSlug,
			title: portalSlug,
			description: '',
			primaryImage: assetFixture,
			secondaryImage: assetFixture,
			tertiaryImage: assetFixture,
			fourthImage: assetFixture,
		},
	});

const filterData = (programId: string, focusSlugs: string[]) => ({
	programId,
	countryIsoCode: 'SL' as const,
	focuses: focusSlugs.map((slug) => ({ id: `${slug}-id`, slug })),
	localPartnerSlugs: [],
});

const stats = (recipientsCount: number) => ({
	campaignsCount: 0,
	recipientsCount,
	countryIsoCode: 'SL' as const,
	payoutCurrency: 'SLE' as const,
	totalPayoutsSum: 0,
	totalPayoutsSumChf: 0,
	isConcluded: false,
});

describe('sdg.utils', () => {
	it('turns goals into slugs and back', () => {
		expect(getSdgSlug(1)).toBe('sdg1');
		expect(getSdgPathTail()).toBe('sdg');
		expect(getSdgPathTail(17)).toBe('sdg/sdg17');
		expect(parseSdgSlug('sdg17')).toBe(17);
		expect(parseSdgSlug('sdg0')).toBeUndefined();
		expect(parseSdgSlug('sdg18')).toBeUndefined();
		expect(parseSdgSlug('sdg01')).toBeUndefined();
		expect(parseSdgSlug('1')).toBeUndefined();
	});

	it('links to the United Nations page in French or English', () => {
		expect(getUnSdgUrl('fr', 3)).toBe('https://sdgs.un.org/fr/goals/goal3');
		expect(getUnSdgUrl('de', 3)).toBe('https://sdgs.un.org/goals/goal3');
		expect(getUnSdgUrl('en')).toBe('https://sdgs.un.org/goals');
	});

	it('wraps around at the first and the last goal', () => {
		expect(getNeighborGoals(1)).toEqual({ previous: 17, next: 2 });
		expect(getNeighborGoals(17)).toEqual({ previous: 16, next: 1 });
	});

	it('reads goals stored as numbers or strings, once each and in order', () => {
		expect(toSdgGoals([10, ' 1 ', '1', 'unknown', 18])).toEqual([1, 10]);
		expect(toSdgGoals(undefined)).toEqual([]);
	});

	it('links goals to focuses and to the programs of those focuses', () => {
		const filterDataByPortalSlug: PublicProgramFilterDataMap = {
			'program-a': filterData('a', ['poverty']),
			'program-b': filterData('b', ['poverty', 'farmers']),
			'program-c': filterData('c', ['artists']),
		};
		const statsByPortalSlug: PublicProgramStatsMap = {
			'program-a': stats(10),
			'program-b': stats(5),
		};

		const summaries = getSdgGoalSummaries({
			focuses: [createFocus('poverty', [1, 2]), createFocus('farmers', ['2']), createFocus('widows', [1])],
			programs: [createProgram('program-a'), createProgram('program-b'), createProgram('program-c')],
			filterDataByPortalSlug,
			statsByPortalSlug,
		});
		const [noPoverty, zeroHunger, health] = summaries;

		expect(summaries).toHaveLength(17);
		expect(noPoverty.focuses.map((focus) => focus.content.portalSlug)).toEqual(['poverty', 'widows']);
		expect([...noPoverty.focusSlugsWithPrograms]).toEqual(['poverty']);
		expect(noPoverty.programs.map((program) => program.content.portalSlug)).toEqual(['program-a', 'program-b']);
		expect(noPoverty.recipientsCount).toBe(15);
		// A program in two focuses of the same goal counts once
		expect(zeroHunger.programs).toHaveLength(2);
		expect(zeroHunger.recipientsCount).toBe(15);
		expect(health).toMatchObject({ focuses: [], programs: [], recipientsCount: 0 });
		expect(getSdgTotals(summaries, statsByPortalSlug)).toEqual({
			goalsCount: 2,
			focusesCount: 3,
			programsCount: 2,
			recipientsCount: 15,
		});
	});
});
