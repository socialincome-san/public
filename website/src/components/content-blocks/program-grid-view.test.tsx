import type { ProgramGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProgramGridView } from './program-grid-view';

jest.mock('@/components/storyblok/program/programs-overview', () => ({
	ProgramsOverview: () => null,
}));

jest.mock('@/lib/storyblok/storyblok-utils', () => ({
	resolveStoryblokLink: () => '/en/usd/programs',
}));

jest.mock('@/modules/programs/program.actions', () => ({
	getPublicProgramFilterDataByPortalSlugsAction: jest.fn(),
	getPublicProgramStatsByPortalSlugsAction: jest.fn(),
}));

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getCountriesAction: jest.fn(),
	getFocusesAction: jest.fn(),
	getLocalPartnersAction: jest.fn(),
	getProgramsAction: jest.fn(),
}));

jest.mock('next-intl/server', () => ({
	getTranslations: () =>
		Promise.resolve((key: string, values?: Record<string, number>) => {
			if (key === 'programs-page.view-all') {
				return `View all ${values?.count ?? 0} programs`;
			}
			if (key === 'programs-page.view-all-programs') {
				return 'View all programs';
			}

			return key;
		}),
}));

const blok: ProgramGrid = {
	component: 'programGrid',
	_uid: 'grid',
	button: [
		{
			component: 'button',
			_uid: 'btn',
			link: { linktype: 'url', url: '/programs', fieldtype: 'multilink', id: '', cached_url: '/programs' },
		},
	],
};

describe('ProgramGridView', () => {
	test('uses count-less label instead of "View all 0 programs" when allProgramsCount is 0', async () => {
		const markup = renderToStaticMarkup(
			await ProgramGridView({
				programs: [],
				statsByPortalSlug: {},
				allProgramsCount: 0,
				blok,
				lang: 'en',
				currency: 'USD',
			}),
		);

		expect(markup).toContain('View all programs');
		expect(markup).not.toContain('View all 0 programs');
	});

	test('shows total program count when allProgramsCount is positive', async () => {
		const markup = renderToStaticMarkup(
			await ProgramGridView({
				programs: [],
				statsByPortalSlug: {},
				allProgramsCount: 12,
				blok,
				lang: 'en',
				currency: 'USD',
			}),
		);

		expect(markup).toContain('View all 12 programs');
	});
});
