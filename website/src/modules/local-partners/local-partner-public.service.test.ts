const mockGetPrograms = jest.fn();
const mockGetDefaultCampaignForProgram = jest.fn();
const mockGetFilterData = jest.fn();
const mockGetCandidatesByLocalPartnerSlug = jest.fn();
const mockGetProgramRecipientCountsByLocalPartnerSlug = jest.fn();

jest.mock('@/modules/storyblok-content/storyblok-content.cache', () => ({ getPrograms: mockGetPrograms }));

jest.mock('@/modules/campaigns/campaign.service', () => ({
	getDefaultCampaignForProgram: mockGetDefaultCampaignForProgram,
}));

jest.mock('@/modules/programs/program.service', () => ({
	getPublicProgramFilterDataByPortalSlugs: mockGetFilterData,
}));

jest.mock('./local-partner.service', () => ({
	getCandidatesByLocalPartnerSlug: mockGetCandidatesByLocalPartnerSlug,
	getProgramRecipientCountsByLocalPartnerSlug: mockGetProgramRecipientCountsByLocalPartnerSlug,
	getPublicLocalPartnerDashboardStatsBySlug: jest.fn(),
	getPublicLocalPartnerOverviewStatsBySlugs: jest.fn(),
}));

import { getLocalPartnerProgramSummaries } from './local-partner-public.service';

describe('getLocalPartnerProgramSummaries', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockGetProgramRecipientCountsByLocalPartnerSlug.mockResolvedValue({ success: true, data: {} });
		mockGetFilterData.mockResolvedValue({ success: true, data: {} });
	});

	test.each([
		{ isConcluded: true, isFundraising: false },
		{ isConcluded: false, isFundraising: true },
	])('reports the status of a program with a running campaign: %o', async ({ isConcluded, isFundraising }) => {
		mockGetPrograms.mockResolvedValue({
			success: true,
			data: [{ slug: 'artists', content: { portalSlug: 'artists', title: 'Artists' } }],
		});
		mockGetCandidatesByLocalPartnerSlug.mockResolvedValue({ success: true, data: { count: 0, isPartnerScoped: false } });
		mockGetProgramRecipientCountsByLocalPartnerSlug.mockResolvedValue({ success: true, data: { 'program-1': 11 } });
		mockGetFilterData.mockResolvedValue({
			success: true,
			data: { artists: { programId: 'program-1', isConcluded, countryIsoCode: 'SL', focuses: [], localPartnerSlugs: [] } },
		});
		mockGetDefaultCampaignForProgram.mockResolvedValue({ success: true, data: { endDate: new Date('2999-01-01') } });

		await expect(getLocalPartnerProgramSummaries('en', 'reunion')).resolves.toMatchObject({
			success: true,
			data: { programs: [{ programId: 'program-1', recipientsCount: 11, isConcluded, isFundraising }] },
		});
	});

	test('includes the candidates even when the programs cannot be loaded', async () => {
		mockGetPrograms.mockResolvedValue({ success: false, error: 'storyblok down' });
		mockGetCandidatesByLocalPartnerSlug.mockResolvedValue({ success: true, data: { count: 4, isPartnerScoped: true } });

		await expect(getLocalPartnerProgramSummaries('en', 'aurora')).resolves.toMatchObject({
			success: true,
			data: { programs: [], candidates: { count: 4, isPartnerScoped: true } },
		});
	});

	test('propagates a failed candidates lookup instead of returning an empty result', async () => {
		mockGetPrograms.mockResolvedValue({ success: true, data: [] });
		mockGetCandidatesByLocalPartnerSlug.mockResolvedValue({ success: false, error: 'db down' });

		await expect(getLocalPartnerProgramSummaries('en', 'aurora')).resolves.toMatchObject({
			success: false,
			error: 'db down',
		});
	});
});
