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
	authorEmail: `${id}@example.com`,
	currency: Currency.CHF,
	amountCollected: id === 'one' ? 900 : 1400,
	endDate: new Date('2027-01-01T00:00:00.000Z'),
	isActive: true,
	programName,
	programPortalSlug,
	programId: `program-${id}`,
	country: id === 'one' ? 'SL' : 'GH',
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

	it('filters by status, program and country and offers the options of all campaigns', () => {
		const ids = (filters: object) =>
			getCampaignTableView([entries[0], { ...entries[1], isActive: false }], campaigns, [], {
				page: 1,
				pageSize: 10,
				search: '',
				...filters,
			}).tableRows.map(({ id }) => id);

		expect(ids({ campaignStatus: 'active' })).toEqual(['one']);
		expect(ids({ campaignStatus: 'inactive' })).toEqual(['two']);
		expect(ids({ programId: 'program-one' })).toEqual(['one']);
		expect(ids({ country: 'GH' })).toEqual(['two']);
		expect(ids({ country: 'GH', campaignStatus: 'active' })).toEqual([]);
		expect(
			getCampaignTableView(entries, campaigns, [], { page: 1, pageSize: 10, search: '', country: 'GH' }).filterOptions,
		).toEqual({
			programs: [
				{ value: 'program-two', label: 'Database fallback' },
				{ value: 'program-one', label: 'Database health' },
			],
			countries: [
				{ value: 'GH', label: 'Ghana' },
				{ value: 'SL', label: 'Sierra Leone' },
			],
		});
	});

	it('searches by author and sorts by the amount raised', () => {
		const query = { page: 1, pageSize: 10, search: '', sortBy: 'amountCollected', sortDirection: 'asc' as const };

		expect(getCampaignTableView(entries, campaigns, [], query).tableRows.map(({ id }) => id)).toEqual(['one', 'two']);
		expect(
			getCampaignTableView(entries, campaigns, [], { ...query, search: 'two@example.com' }).tableRows.map(({ id }) => id),
		).toEqual(['two']);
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
