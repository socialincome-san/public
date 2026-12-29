import { HeroHeader } from '@/components/storyblok/shared/hero-header';
import type { Country, Program } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { resultFail, resultOk } from '@/lib/result';
import { assetFixture, createStoryFixture, richTextFixture } from '@/lib/storyblok/story-fixture';
import {
	getPublicProgramFilterDataByPortalSlugsAction,
	getPublicProgramStatsByPortalSlugsAction,
} from '@/modules/programs/program.actions';
import { getProgramsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { renderToStaticMarkup } from 'react-dom/server';
import { CountryDetail } from './country-detail';

jest.mock('@/components/storyblok/shared/hero-header', () => ({ HeroHeader: jest.fn(() => null) }));
jest.mock('@/components/breadcrumb/breadcrumb', () => ({ Breadcrumb: () => null }));
jest.mock('@/components/breadcrumb/build-breadcrumb-links', () => ({ buildBreadcrumbLinks: () => Promise.resolve([]) }));
jest.mock('@/components/community/community', () => ({ Community: () => null }));
jest.mock('@/components/content-blocks/local-partner-grid', () => ({ LocalPartnerGridBlock: () => null }));
jest.mock('@/components/content-blocks/local-partners-teaser-row', () => ({ LocalPartnersTeaserRowContent: () => null }));
jest.mock('@/components/donation-wizard/donation-form', () => ({ DonationForm: () => null }));
jest.mock('@/components/storyblok/shared/country-office-section', () => ({ CountryOfficeSection: () => null }));
jest.mock('@/components/storyblok/program/programs-overview', () => ({ ProgramsOverview: () => null }));
jest.mock('./country-map', () => ({ CountryMap: () => null }));
jest.mock('./country-payouts-total', () => ({ CountryPayoutsTotal: () => null }));
jest.mock('./country-programs', () => ({ CountryPrograms: () => null }));
jest.mock('./country-statistics', () => ({ CountryStatistics: () => null }));
jest.mock('./country-statistics-skeleton', () => ({ CountryStatisticsSkeleton: () => null }));

jest.mock('@/modules/recipients/recipient.actions', () => ({
	getRecipientStatusBreakdownAction: () => Promise.resolve({ success: false, error: 'unavailable' }),
}));

jest.mock('@/modules/programs/program.actions', () => ({
	getPublicProgramFilterDataByPortalSlugsAction: jest.fn(),
	getPublicProgramStatsByPortalSlugsAction: jest.fn(),
}));

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getProgramsAction: jest.fn(),
}));

let mockLanguage: WebsiteLanguage = 'en';

jest.mock('next-intl/server', () => ({
	getTranslations: () =>
		Promise.resolve((key: string) => {
			const messages: unknown = jest.requireActual(`@/lib/i18n/locales/${mockLanguage}/website-common.json`);

			return key
				.split('.')
				.reduce((node, part): unknown => (node instanceof Object ? Reflect.get(node, part) : undefined), messages);
		}),
}));

const programStory = (portalSlug: string) =>
	createStoryFixture<Program>({
		uuid: portalSlug,
		content: {
			component: 'program',
			_uid: portalSlug,
			portalSlug,
			title: portalSlug,
			description: '',
			heroImage: assetFixture,
			primaryImage: assetFixture,
			secondaryImage: assetFixture,
			tertiaryImage: assetFixture,
			fourthImage: assetFixture,
		},
	});

const stats = (isConcluded: boolean) => ({
	campaignsCount: 0,
	recipientsCount: 0,
	countryIsoCode: 'SL' as const,
	payoutCurrency: 'SLE' as const,
	totalPayoutsSum: 0,
	totalPayoutsSumChf: 0,
	isConcluded,
});

const mockPrograms = (programs: { slug: string; country: 'SL' | 'GH'; isConcluded?: boolean }[]) => {
	jest.mocked(getProgramsAction).mockResolvedValue(resultOk(programs.map(({ slug }) => programStory(slug))));
	jest
		.mocked(getPublicProgramFilterDataByPortalSlugsAction)
		.mockResolvedValue(
			resultOk(
				Object.fromEntries(
					programs.map(({ slug, country }) => [
						slug,
						{ programId: slug, countryIsoCode: country, focuses: [], localPartnerSlugs: [] },
					]),
				),
			),
		);
	jest
		.mocked(getPublicProgramStatsByPortalSlugsAction)
		.mockResolvedValue(
			resultOk(Object.fromEntries(programs.map(({ slug, isConcluded }) => [slug, stats(isConcluded ?? false)]))),
		);
};

const renderStats = async (lang: WebsiteLanguage = 'en') => {
	mockLanguage = lang;
	const country = createStoryFixture<Country>({
		content: {
			component: 'Country',
			_uid: 'sl',
			isoCode: 'SL',
			title: 'Sierra Leone',
			description: richTextFixture,
			heroImage: assetFixture,
		},
	});
	// The database counts one program more than there are published program pages
	const pageStats = { activeProgramsCount: 13, recipientsCount: 0, candidatesCount: 0 };
	renderToStaticMarkup(await CountryDetail({ country, lang, currency: 'USD', pageStats, community: null }));

	return jest.mocked(HeroHeader).mock.calls.at(-1)?.[0].stats ?? [];
};

beforeEach(() => {
	jest.clearAllMocks();
});

test.each<[WebsiteLanguage, string, string, string]>([
	['en', 'programs', 'Active', 'Concluded'],
	['de', 'Programme', 'Aktiv', 'Abgeschlossen'],
	['fr', 'programmes', 'Actif', 'Terminé'],
	['it', 'programmi', 'Attivo', 'Concluso'],
])('counts the published programs of the country by status (%s)', async (lang, label, active, concluded) => {
	mockPrograms([
		{ slug: 'one', country: 'SL' },
		{ slug: 'two', country: 'SL' },
		{ slug: 'three', country: 'SL', isConcluded: true },
		{ slug: 'elsewhere', country: 'GH' },
	]);

	expect((await renderStats(lang))[0]).toEqual({
		value: 3,
		label,
		breakdown: {
			rows: [
				{ label: active, value: 2 },
				{ label: concluded, value: 1 },
			],
		},
	});
});

test('hides a status without programs and uses the singular label', async () => {
	mockPrograms([{ slug: 'one', country: 'SL' }]);

	expect((await renderStats())[0]).toEqual({
		value: 1,
		label: 'program',
		breakdown: { rows: [{ label: 'Active', value: 1 }] },
	});
});

test.each([
	['programs', () => jest.mocked(getProgramsAction).mockResolvedValue(resultFail('unavailable'))],
	[
		'program countries',
		() => jest.mocked(getPublicProgramFilterDataByPortalSlugsAction).mockResolvedValue(resultFail('unavailable')),
	],
	[
		'program statuses',
		() => jest.mocked(getPublicProgramStatsByPortalSlugsAction).mockResolvedValue(resultFail('unavailable')),
	],
])('leaves the programs badge out when the %s could not be loaded', async (_, fail) => {
	mockPrograms([{ slug: 'one', country: 'SL' }]);
	fail();

	expect((await renderStats()).map(({ label }) => label)).toEqual(['recipients', 'candidates']);
});
