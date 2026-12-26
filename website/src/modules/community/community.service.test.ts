const mockGetCommunityGlobals = jest.fn();
const mockGetAllPersons = jest.fn();
const mockGetPrimaryRoleLabels = jest.fn();
const mockGetArticlesByUuids = jest.fn();
const mockGetCommunityPages = jest.fn();
const mockGetContributionAreaLabels = jest.fn();
const mockGetDocuments = jest.fn();
const mockGetLocalPartners = jest.fn();

jest.mock('@/modules/storyblok-content/storyblok-content.cache', () => ({
	getCommunityGlobals: mockGetCommunityGlobals,
	getAllPersons: mockGetAllPersons,
	getPrimaryRoleLabels: mockGetPrimaryRoleLabels,
	getArticlesByUuids: mockGetArticlesByUuids,
	getCommunityPages: mockGetCommunityPages,
	getContributionAreaLabels: mockGetContributionAreaLabels,
	getDocuments: mockGetDocuments,
	getLocalPartners: mockGetLocalPartners,
}));

import type { CommunityPage } from './community.schemas';
import {
	getCommunityPanelData,
	getPersonAssessments,
	getPersonContributions,
	getPersonDocuments,
} from './community.service';

const person = (uuid: string, firstName: string, volunteerStatus: string, country: string) => ({
	uuid,
	slug: firstName.toLowerCase(),
	content: { firstName, lastName: 'Test', fullName: `${firstName} Test`, volunteerStatus, country },
});

beforeEach(() => {
	mockGetContributionAreaLabels.mockResolvedValue({
		success: true,
		data: { content: 'Inhalt', research: 'Recherche', translation: 'Übersetzung' },
	});
});

const page = (overrides: CommunityPage = {}): CommunityPage => ({ communityEnabled: true, ...overrides });

describe('getCommunityPanelData', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetCommunityGlobals.mockResolvedValue({
			success: true,
			data: {
				content: {
					headline: 'Made by many.',
					tickerItems: 'One\n\n Two ',
					worlds: [{ name: 'In the code', people: ['p1', 'missing'] }],
					defaultArticles: ['default-article'],
				},
			},
		});
		mockGetAllPersons.mockResolvedValue({
			success: true,
			data: [person('p1', 'Ada', 'active', 'ch'), person('p2', 'Bo', 'active', 'ch'), person('p3', 'Cy', 'inactive', 'sl')],
		});
		mockGetPrimaryRoleLabels.mockResolvedValue({ success: true, data: { dev: 'Development', design: 'Design' } });
		mockGetArticlesByUuids.mockResolvedValue({ success: true, data: [] });
	});

	it('returns null without loading anything when the page has not enabled it', async () => {
		const result = await getCommunityPanelData(page({ communityEnabled: false }), 'en', 'USD');

		expect(result).toEqual({ success: true, data: null });
		expect(mockGetCommunityGlobals).not.toHaveBeenCalled();
	});

	it('counts active volunteers, their countries and the roles', async () => {
		const result = await getCommunityPanelData(page(), 'en', 'USD');

		expect(result.success && result.data).toMatchObject({ volunteerCount: 2, countryCount: 1, roleCount: 2 });
	});

	it('drops blank ticker lines and references to unknown persons', async () => {
		const result = await getCommunityPanelData(page(), 'en', 'USD');

		expect(result.success && result.data).toMatchObject({
			tickerItems: ['One', 'Two'],
			worlds: [{ name: 'In the code', people: [{ name: 'Ada Test', href: '/en/usd/person/ada' }] }],
		});
	});

	it('prefers the page articles over the default articles', async () => {
		await getCommunityPanelData(page({ communityArticles: ['page-article'] }), 'en', 'USD');

		expect(mockGetArticlesByUuids).toHaveBeenCalledWith('en', ['page-article']);
	});

	it('falls back to the default articles', async () => {
		await getCommunityPanelData(page(), 'en', 'USD');

		expect(mockGetArticlesByUuids).toHaveBeenCalledWith('en', ['default-article']);
	});

	it('fails when the role labels are missing', async () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGetPrimaryRoleLabels.mockResolvedValue({ success: false, error: 'Not found', status: 404 });

		const result = await getCommunityPanelData(page(), 'en', 'USD');

		expect(result.success).toBe(false);
		expect(consoleError).toHaveBeenCalled();
	});

	it('labels the contributor groups from the datasource and keeps legacy free text', async () => {
		const result = await getCommunityPanelData(
			page({
				communityContributors: [
					{ label: 'content', people: ['p1'] },
					{ label: 'Mobile Developers', people: ['p2'] },
				],
			}),
			'de',
			'USD',
		);

		expect(result.success && result.data?.maintainers.map((group) => group.label)).toEqual(['Inhalt', 'Mobile Developers']);
	});

	it('fails when the community globals are missing', async () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGetCommunityGlobals.mockResolvedValue({ success: false, error: 'Not found', status: 404 });

		const result = await getCommunityPanelData(page(), 'en', 'USD');

		expect(result.success).toBe(false);
		expect(consoleError).toHaveBeenCalled();
	});
});

describe('getPersonContributions', () => {
	const story = (name: string, fullSlug: string, content: Record<string, unknown>) => ({
		name,
		full_slug: fullSlug,
		content,
	});

	it('lists the pages that name the person, with the labels of their groups as roles', async () => {
		mockGetCommunityPages.mockResolvedValue({
			success: true,
			data: [
				story('Mission', 'pages/mission', {
					communityContributors: [
						{ label: 'content', people: ['p1', 'p2'] },
						{ label: 'research', people: [{ uuid: 'p1' }] },
						{ label: ' content ', people: ['p1'] },
					],
				}),
				story('sierra-leone', 'pages/countries/sierra-leone', {
					title: 'Sierra Leone',
					communityContributors: [{ label: 'Legacy text', people: ['p1'] }],
				}),
				story('Elsewhere', 'pages/elsewhere', { communityContributors: [{ label: 'Content', people: ['p2'] }] }),
				story('Empty', 'pages/empty', {}),
				story('Unfinished', 'pages/unfinished', { communityContributors: [{ label: 'Content' }, { people: ['p1'] }] }),
			],
		});

		const result = await getPersonContributions('p1', 'de', 'USD');

		expect(result).toEqual({
			success: true,
			data: [
				{ title: 'Mission', href: '/de/usd/mission', roles: ['Inhalt', 'Recherche'] },
				{ title: 'Sierra Leone', href: '/de/usd/countries/sierra-leone', roles: ['Legacy text'] },
			],
		});
	});

	it('fails when the pages cannot be loaded', async () => {
		mockGetCommunityPages.mockResolvedValue({ success: false, error: 'Not found', status: 404 });

		const result = await getPersonContributions('p1', 'en', 'USD');

		expect(result.success).toBe(false);
	});
});

describe('getPersonAssessments', () => {
	const partner = (name: string, slug: string, content: Record<string, unknown>) => ({
		name,
		full_slug: `pages/local-partners/${slug}`,
		content: { title: '', ...content },
	});

	it('lists the local partners whose assessment the person led or reviewed', async () => {
		mockGetLocalPartners.mockResolvedValue({
			success: true,
			data: [
				partner('aurora', 'aurora', { title: ' Aurora Foundation ', countryIsoCode: 'sl', assessmentLead: ['p1'] }),
				partner('Jamil', 'jamil', { assessmentLead: [{ uuid: 'p2' }], assessmentReviewer: [{ uuid: 'p1' }] }),
				partner('Both', 'both', { countryIsoCode: 'xx', assessmentLead: ['p1'], assessmentReviewer: ['p1'] }),
				partner('Others', 'others', { assessmentLead: ['p2'] }),
				partner('Unassessed', 'unassessed', {}),
			],
		});

		const result = await getPersonAssessments('p1', 'de', 'USD');

		expect(result).toEqual({
			success: true,
			data: [
				{ title: 'Aurora Foundation', href: '/de/usd/local-partners/aurora', countryCode: 'SL', roles: ['lead'] },
				{ title: 'Jamil', href: '/de/usd/local-partners/jamil', countryCode: undefined, roles: ['reviewer'] },
				{ title: 'Both', href: '/de/usd/local-partners/both', countryCode: undefined, roles: ['lead', 'reviewer'] },
			],
		});
	});

	it('fails when the local partners cannot be loaded', async () => {
		mockGetLocalPartners.mockResolvedValue({ success: false, error: 'Could not fetch Storyblok local partners' });

		expect((await getPersonAssessments('p1', 'en', 'USD')).success).toBe(false);
	});
});

describe('getPersonDocuments', () => {
	const file = (filename: string, language = 'en') => ({ file: { filename }, language });
	const document = (name: string, content: Record<string, unknown>) => ({
		uuid: `uuid-${name}`,
		name,
		content: { files: [file(`https://a.storyblok.com/${name}.pdf`)], ...content },
	});
	const titles = (result: Awaited<ReturnType<typeof getPersonDocuments>>) =>
		result.success ? result.data.map(({ title }) => title) : [];

	it('lists the documents that credit the person, newest first, linked to their file', async () => {
		mockGetDocuments.mockResolvedValue({
			success: true,
			data: [
				document('annual-report-2023', { title: 'Annual Report 2023', year: '2023', authors: ['p2', 'p1'] }),
				document('Financial Statement 2025', { year: '2025', authors: ['p1'] }),
				document('Annual Report 2025', { year: '2025', authors: ['p1'] }),
				document('Fourth author', { year: '2024', authors: ['p2', 'p3', 'p4', 'p1'] }),
				document('Without a file', { year: '2024', authors: ['p1'], files: [file('', 'de')] }),
				document('Others', { year: '2024', authors: ['p2'] }),
				document('No authors', { year: '2024' }),
			],
		});

		const result = await getPersonDocuments('p1', 'en');

		expect(result).toEqual({
			success: true,
			data: [
				{
					id: 'uuid-Annual Report 2025',
					title: 'Annual Report 2025',
					href: 'https://a.storyblok.com/Annual Report 2025.pdf',
				},
				{
					id: 'uuid-Financial Statement 2025',
					title: 'Financial Statement 2025',
					href: 'https://a.storyblok.com/Financial Statement 2025.pdf',
				},
				{
					id: 'uuid-annual-report-2023',
					title: 'Annual Report 2023',
					href: 'https://a.storyblok.com/annual-report-2023.pdf',
				},
			],
		});
	});

	it('links the file in the page language, or else the first file', async () => {
		const files = [file('https://a.storyblok.com/report-en.pdf'), file('https://a.storyblok.com/report-de.pdf', 'de')];
		mockGetDocuments.mockResolvedValue({
			success: true,
			data: [
				document('Report', { year: '2024', authors: ['p1'], files }),
				document('Bilingual', { year: '2023', authors: ['p1'], files: [file('https://a.storyblok.com/both.pdf', 'en+de')] }),
			],
		});

		const hrefs = async (language: string) => {
			const result = await getPersonDocuments('p1', language);

			return result.success ? result.data.map(({ href }) => href) : [];
		};

		expect(await hrefs('de')).toEqual(['https://a.storyblok.com/report-de.pdf', 'https://a.storyblok.com/both.pdf']);
		expect(await hrefs('en')).toEqual(['https://a.storyblok.com/report-en.pdf', 'https://a.storyblok.com/both.pdf']);
		expect(await hrefs('fr')).toEqual(['https://a.storyblok.com/report-en.pdf', 'https://a.storyblok.com/both.pdf']);
	});

	it('keeps two documents with the same title apart', async () => {
		mockGetDocuments.mockResolvedValue({
			success: true,
			data: [
				{ ...document('Report', { year: '2024', authors: ['p1'] }), uuid: 'first' },
				{ ...document('Report', { year: '2024', authors: ['p1'] }), uuid: 'second' },
			],
		});

		const result = await getPersonDocuments('p1', 'en');

		expect(result.success && result.data.map(({ id }) => id)).toEqual(['first', 'second']);
	});

	it('sorts a document without a usable year by its publish date', async () => {
		mockGetDocuments.mockResolvedValue({
			success: true,
			data: [
				{
					...document('A first published 2021', { year: '', authors: ['p1'] }),
					first_published_at: '2021-03-01T09:00:00.000Z',
				},
				{
					...document('B published 2023', { year: '', publishedAt: '2023-04-01 00:00', authors: ['p1'] }),
					first_published_at: '2020-01-01T09:00:00.000Z',
				},
				document('C year 2022', { year: '2022', authors: ['p1'] }),
				document('D published 2024', { year: 'n/a', publishedAt: '2024-04-01 00:00', authors: ['p1'] }),
				document('E year with spaces 2025', { year: ' 2025 ', authors: ['p1'] }),
			],
		});

		expect(titles(await getPersonDocuments('p1', 'en'))).toEqual([
			'E year with spaces 2025',
			'D published 2024',
			'B published 2023',
			'C year 2022',
			'A first published 2021',
		]);
	});

	it('fails when the documents cannot be loaded', async () => {
		mockGetDocuments.mockResolvedValue({ success: false, error: 'Could not fetch Storyblok stories' });

		expect((await getPersonDocuments('p1', 'en')).success).toBe(false);
	});
});
