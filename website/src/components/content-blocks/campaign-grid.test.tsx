import { CampaignsOverview } from '@/components/campaign/campaigns-overview';
import { getCampaignCards } from '@/components/campaign/get-teaser-campaigns';
import type { CampaignGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import type { PublicCampaignCard } from '@/modules/campaigns/campaign.types';
import { renderToStaticMarkup } from 'react-dom/server';
import { CampaignGridBlock } from './campaign-grid';

jest.mock('@/components/campaign/get-teaser-campaigns', () => ({
	getCampaignCards: jest.fn(),
}));

jest.mock('@/components/campaign/campaigns-overview', () => ({
	CampaignsOverview: jest.fn(() => null),
}));

// Reaches the database through the campaign creation dialog
jest.mock('@/components/content-blocks/block-button', () => ({
	hasBlockButton: jest.fn(() => false),
}));

jest.mock('@storyblok/react', () => ({
	storyblokEditable: jest.fn(() => ({})),
}));

// Its Markdown parser is ESM only, which Jest does not load
jest.mock('@/components/storyblok-markdown', () => ({
	StoryblokMarkdown: ({ children }: { children: string }) => children,
}));

const campaigns: PublicCampaignCard[] = ['d', 'b', 'a', 'c'].map((id) => ({
	id,
	title: id,
	slug: id,
	creatorName: null,
	currency: 'CHF',
	endDate: new Date('2027-01-01T00:00:00.000Z'),
	goal: null,
	isActive: true,
}));

const searchParams = Promise.resolve({ status: 'concluded' });

const renderBlock = async (fields: Partial<CampaignGrid>) => {
	const blok: CampaignGrid = { component: 'campaignGrid', _uid: 'grid', ...fields };

	return renderToStaticMarkup(await CampaignGridBlock({ blok, lang: 'en', currency: 'USD', searchParams }));
};

const getOverviewProps = () => jest.mocked(CampaignsOverview).mock.calls[0]?.[0];

beforeEach(() => {
	jest.clearAllMocks();
	jest.mocked(getCampaignCards).mockResolvedValue({ campaigns, statsById: {} });
});

test('shows three active campaigns without a filter bar when no option is set', async () => {
	await renderBlock({});

	expect(getCampaignCards).toHaveBeenCalledWith('en', 'active');
	expect(getOverviewProps()?.campaigns.map(({ id }) => id)).toEqual(['d', 'b', 'a']);
	expect(getOverviewProps()?.searchParams).toBeUndefined();
});

test('sorts before it applies the maximum', async () => {
	await renderBlock({ status: 'all', sortBy: 'alphabetical' });

	expect(getCampaignCards).toHaveBeenCalledWith('en', 'all');
	expect(getOverviewProps()?.campaigns.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
});

test('renders nothing without campaigns', async () => {
	jest.mocked(getCampaignCards).mockResolvedValue({ campaigns: [], statsById: {} });

	expect(await renderBlock({})).toBe('');
});

test('loads every campaign for the filter bar, which filters by status itself', async () => {
	await renderBlock({ showFilters: true, status: 'concluded' });

	expect(getCampaignCards).toHaveBeenCalledWith('en', 'all');
});
