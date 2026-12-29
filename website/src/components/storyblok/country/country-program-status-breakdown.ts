import { getPortalSlugs } from '@/components/content-blocks/program-grid-view';
import { programMatchesGridFilter } from '@/components/content-blocks/program-grid.utils';
import { getProgramStatus } from '@/components/storyblok/program/programs-overview.server';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import {
	getPublicProgramFilterDataByPortalSlugsAction,
	getPublicProgramStatsByPortalSlugsAction,
} from '@/modules/programs/program.actions';
import { getProgramsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { MediaHeroPillProps } from '@socialincome/design-system/layout/media-hero/media-hero';

// Counts the published program pages, not the database records, so the number matches the programs page
export const getCountryProgramStatusBreakdown = async (
	countryIsoCode: string,
	lang: WebsiteLanguage,
	t: (key: `status-filter.${'active' | 'concluded'}`) => string,
): Promise<{ programsCount?: number; breakdown?: MediaHeroPillProps['breakdown'] }> => {
	const programsResult = await getProgramsAction(lang);
	if (!programsResult.success) {
		return {};
	}
	const portalSlugs = getPortalSlugs(programsResult.data);
	const [filterDataResult, statsResult] = await Promise.all([
		getPublicProgramFilterDataByPortalSlugsAction(portalSlugs),
		getPublicProgramStatsByPortalSlugsAction(portalSlugs),
	]);
	if (!filterDataResult.success || !statsResult.success) {
		return {};
	}
	const statuses = programsResult.data
		.filter((program) => programMatchesGridFilter(program, { by: 'country', value: countryIsoCode }, filterDataResult.data))
		.map((program) => getProgramStatus(program, statsResult.data));
	const rows = (['active', 'concluded'] as const).map((status) => ({
		label: t(`status-filter.${status}`),
		value: statuses.filter((programStatus) => programStatus === status).length,
	}));

	return { programsCount: statuses.length, breakdown: { rows: rows.filter(({ value }) => value > 0) } };
};
