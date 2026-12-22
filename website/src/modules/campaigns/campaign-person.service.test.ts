const mockGetCampaigns = jest.fn();
const mockGetCampaignsForCmsJoin = jest.fn();
const mockFindCampaignsForPublicStats = jest.fn();
const mockGetLatestRateForCurrency = jest.fn();

jest.mock('@/modules/storyblok-content/storyblok-content.cache', () => ({ getCampaigns: mockGetCampaigns }));
jest.mock('./campaign.service', () => ({ getCampaignsForCmsJoin: mockGetCampaignsForCmsJoin }));
jest.mock('./campaign.repository.read', () => ({ findCampaignsForPublicStats: mockFindCampaignsForPublicStats }));
jest.mock('@/modules/exchange-rates/exchange-rate.service', () => ({
	getLatestRateForCurrency: mockGetLatestRateForCurrency,
}));

import { getPersonCampaigns } from './campaign-person.service';

const story = (slug: string, title: string, owners?: unknown) => ({
	full_slug: `pages/campaigns/${slug}`,
	content: { title, portalSlug: slug, owners },
});
const campaign = (slug: string, isActive: boolean, endDate: string) => ({
	id: `id-${slug}`,
	slug,
	isActive,
	endDate: new Date(endDate),
});

beforeEach(() => {
	jest.clearAllMocks();
	mockGetCampaigns.mockResolvedValue({
		success: true,
		data: [
			story('old', 'Old', ['lea']),
			story('shared', 'Shared', ['isa', { uuid: 'lea' }]),
			story('other', 'Other', ['isa']),
			story('nobody', 'Nobody'),
			story('not-in-database', 'Not in database', ['lea']),
		],
	});
	mockGetCampaignsForCmsJoin.mockResolvedValue({
		success: true,
		data: [
			campaign('old', false, '2025-01-01'),
			campaign('shared', true, '2027-01-01'),
			campaign('other', true, '2027-01-01'),
		],
	});
	mockFindCampaignsForPublicStats.mockResolvedValue([
		{ additionalAmountChf: '50', contributions: [{ amountChf: '100' }, { amountChf: '25.5' }] },
		{ additionalAmountChf: null, contributions: [{ amountChf: '24.5' }] },
	]);
	mockGetLatestRateForCurrency.mockResolvedValue({ success: true, data: { currency: 'USD', rate: 1.25 } });
});

describe('getPersonCampaigns', () => {
	it('lists the campaigns the person owns, also with others, running ones first', async () => {
		const result = await getPersonCampaigns('lea', 'en', 'CHF');

		expect(result).toEqual({
			success: true,
			data: {
				raisedAmount: 200,
				items: [
					{ id: 'id-shared', title: 'Shared', href: '/en/chf/campaigns/shared', isActive: true },
					{ id: 'id-old', title: 'Old', href: '/en/chf/campaigns/old', isActive: false },
				],
			},
		});
		expect(mockGetCampaignsForCmsJoin).toHaveBeenCalledWith({ activity: 'all' });
		expect(mockFindCampaignsForPublicStats).toHaveBeenCalledWith(['id-shared', 'id-old']);
	});

	it('converts the raised amount to the currency of the visitor', async () => {
		const result = await getPersonCampaigns('lea', 'en', 'USD');

		expect(result.success && result.data.raisedAmount).toBe(250);
	});

	it('does not query the database for a person without campaigns', async () => {
		const result = await getPersonCampaigns('ada', 'en', 'CHF');

		expect(result).toEqual({ success: true, data: { raisedAmount: 0, items: [] } });
		expect(mockGetCampaignsForCmsJoin).not.toHaveBeenCalled();
	});

	it('needs no exchange rate when none of the owned campaigns are in the database', async () => {
		mockGetCampaignsForCmsJoin.mockResolvedValue({ success: true, data: [] });
		mockGetLatestRateForCurrency.mockResolvedValue({ success: false, error: 'No exchange rate found' });

		expect(await getPersonCampaigns('lea', 'en', 'EUR')).toEqual({
			success: true,
			data: { raisedAmount: 0, items: [] },
		});
	});

	it('fails when Storyblok cannot be reached', async () => {
		mockGetCampaigns.mockResolvedValue({ success: false, error: 'Could not fetch Storyblok stories' });

		expect((await getPersonCampaigns('lea', 'en', 'CHF')).success).toBe(false);
	});

	it('fails without an exchange rate instead of showing a wrong amount', async () => {
		mockGetLatestRateForCurrency.mockResolvedValue({ success: false, error: 'No exchange rate found' });

		expect((await getPersonCampaigns('lea', 'en', 'EUR')).success).toBe(false);
	});

	it.each([0, -1, Number.NaN])('fails with the invalid exchange rate %s', async (rate) => {
		mockGetLatestRateForCurrency.mockResolvedValue({ success: true, data: { currency: 'USD', rate } });

		expect((await getPersonCampaigns('lea', 'en', 'USD')).success).toBe(false);
	});
});
