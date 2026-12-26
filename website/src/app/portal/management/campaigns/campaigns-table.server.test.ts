import type { CampaignStory } from '@/components/storyblok/campaign/campaign.types';
import type { ProgramStory } from '@/components/storyblok/program/program.types';
import { Currency } from '@/generated/prisma/client';
import type { Campaign, Program } from '@/generated/storyblok/types/109655/storyblok-components';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { CampaignTableEntry } from '@/modules/campaigns/campaign.types';
import { getCampaignTableView } from './campaigns-table.server';

jest.mock('@/generated/prisma/client', () => ({
	Currency: { CHF: 'CHF' },
}));

const createProgram = (portalSlug: string, title: string): ProgramStory =>
	createStoryFixture<Program>({
		uuid: portalSlug,
		slug: portalSlug,
		content: {
			portalSlug,
			title,
			description: '',
			primaryImage: assetFixture,
			secondaryImage: assetFixture,
			tertiaryImage: assetFixture,
			fourthImage: assetFixture,
			component: 'program',
			_uid: portalSlug,
		},
	});

const createCampaign = (portalSlug: string): CampaignStory =>
	createStoryFixture<Campaign>({
		slug: portalSlug,
		content: {
			portalSlug,
			title: `Campaign ${portalSlug}`,
			description: '',
			primaryImage: assetFixture,
			creatorName: '',
			quote: '',
			component: 'Campaign',
			_uid: portalSlug,
		},
	});

const createEntry = ({
	id,
	programPortalSlug,
	programName,
	createdAt,
}: {
	id: string;
	programPortalSlug: string | null;
	programName: string | null;
	createdAt: string;
}): CampaignTableEntry => ({
	id,
	currency: Currency.CHF,
	endDate: new Date('2027-01-01T00:00:00.000Z'),
	isActive: true,
	programName,
	programPortalSlug,
	createdAt: new Date(createdAt),
	slug: id,
});

describe('campaign table server helpers', () => {
	const entries = [
		createEntry({
			id: 'one',
			programPortalSlug: 'health',
			programName: 'Database health',
			createdAt: '2026-01-01T00:00:00.000Z',
		}),
		createEntry({
			id: 'two',
			programPortalSlug: 'missing',
			programName: 'Database fallback',
			createdAt: '2026-02-01T00:00:00.000Z',
		}),
	];
	const campaigns = [createCampaign('one'), createCampaign('two')];

	it('uses the CMS program title and falls back to the database name', () => {
		const result = getCampaignTableView(entries, campaigns, [createProgram('health', 'CMS health')], {
			page: 1,
			pageSize: 10,
			search: '',
		});

		expect(result.tableRows.map(({ programName }) => programName)).toEqual(['Database fallback', 'CMS health']);
		expect(result.tableRows.map(({ title }) => title)).toEqual(['Campaign two', 'Campaign one']);
	});

	it('includes campaigns without a slug and does not generate a public link', () => {
		const result = getCampaignTableView([{ ...entries[0], id: 'internal-campaign', slug: null }], [], [], {
			page: 1,
			pageSize: 10,
			search: '',
		});
		expect(result.tableRows[0]).toMatchObject({
			id: 'internal-campaign',
			slug: null,
			title: 'Campaign internal-campaign',
			link: null,
		});
	});

	it('searches and sorts using the CMS program title before paginating', () => {
		const result = getCampaignTableView(entries, campaigns, [createProgram('health', 'CMS health')], {
			page: 1,
			pageSize: 10,
			search: 'cms health',
			sortBy: 'programName',
			sortDirection: 'asc',
		});

		expect(result.totalCount).toBe(1);
		expect(result.tableRows.map(({ id }) => id)).toEqual(['one']);
	});

	it('searches only the given fields', () => {
		const result = getCampaignTableView(
			entries,
			campaigns,
			[createProgram('health', 'CMS health')],
			{ page: 1, pageSize: 10, search: 'cms health' },
			['id', 'slug', 'title', 'link'],
		);

		expect(result.totalCount).toBe(0);
	});
});
