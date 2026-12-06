import type { PublicCampaignCard, PublicCampaignStats } from '@/modules/campaigns/campaign.types';
import { getGridCampaignActivity, limitGridCampaigns, sortGridCampaigns } from './campaign-grid.utils';

const createCampaign = (id: string, title: string, endDate: string, isActive = true): PublicCampaignCard => ({
	id,
	title,
	slug: id,
	creatorName: null,
	currency: 'CHF',
	endDate: new Date(endDate),
	goal: null,
	isActive,
});

const createStats = (contributionsCount: number): PublicCampaignStats => ({
	contributionsCount,
	daysLeft: 0,
	amountCollected: null,
	percentageCollected: null,
});

const school = createCampaign('school', 'School run', '2027-03-01T00:00:00.000Z');
const birthday = createCampaign('birthday', 'Birthday', '2027-01-15T00:00:00.000Z');
const marathon = createCampaign('marathon', 'Marathon', '2025-06-01T00:00:00.000Z', false);
const wedding = createCampaign('wedding', 'Wedding', '2026-02-01T00:00:00.000Z', false);
const campaigns = [school, marathon, birthday, wedding];
const statsById = { school: createStats(4), birthday: createStats(12), marathon: createStats(30) };

const ids = (list: PublicCampaignCard[]) => list.map((campaign) => campaign.id);

describe('getGridCampaignActivity', () => {
	test('shows active campaigns unless another status is chosen', () => {
		expect(getGridCampaignActivity({})).toBe('active');
		expect(getGridCampaignActivity({ status: '' })).toBe('active');
		expect(getGridCampaignActivity({ status: 'concluded' })).toBe('inactive');
		expect(getGridCampaignActivity({ status: 'all' })).toBe('all');
	});

	test('loads every campaign for the filter bar, whatever status is chosen', () => {
		expect(getGridCampaignActivity({ showFilters: true, status: 'concluded' })).toBe('all');
	});
});

describe('sortGridCampaigns', () => {
	test('keeps the given order without a sort option', () => {
		expect(sortGridCampaigns(campaigns, '', statsById, 'en')).toEqual(campaigns);
	});

	test('puts the campaign that ends next first and concluded ones last, the most recently ended first', () => {
		expect(ids(sortGridCampaigns(campaigns, 'endingSoon', statsById, 'en'))).toEqual([
			'birthday',
			'school',
			'wedding',
			'marathon',
		]);
	});

	test('sorts by contributions, counting campaigns without stats as zero', () => {
		expect(ids(sortGridCampaigns(campaigns, 'contributions', statsById, 'en'))).toEqual([
			'marathon',
			'birthday',
			'school',
			'wedding',
		]);
	});

	test('sorts by title', () => {
		expect(ids(sortGridCampaigns(campaigns, 'alphabetical', statsById, 'en'))).toEqual([
			'birthday',
			'marathon',
			'school',
			'wedding',
		]);
	});
});

describe('limitGridCampaigns', () => {
	const many = Array.from({ length: 8 }, (_, index) => createCampaign(`c${index}`, `Campaign ${index}`, '2027-01-01'));

	test('shows three campaigns by default, as the block did before it had a maximum', () => {
		expect(limitGridCampaigns(many, undefined)).toHaveLength(3);
		expect(limitGridCampaigns(many, '')).toHaveLength(3);
	});

	test('applies the chosen maximum', () => {
		expect(limitGridCampaigns(many, '6')).toHaveLength(6);
		expect(limitGridCampaigns(many, 'all')).toHaveLength(8);
	});
});
