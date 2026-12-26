import type { Result } from '@/lib/result';
import type { SelectionFunnelStats } from './transparency.types';

const mockGetSelectionFunnelStats = jest.fn<Promise<Result<SelectionFunnelStats>>, [language: string]>();

jest.mock('./transparency.cache', () => ({
	getSelectionFunnelStats: mockGetSelectionFunnelStats,
}));

import { getSelectionFunnelStatsAction } from './transparency.actions';

describe('getSelectionFunnelStatsAction', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	it.each(['en', 'de', 'fr', 'it'])('forwards the %s language', async (language) => {
		const data: SelectionFunnelStats = { partnerCount: 12, poolCount: 40, recipientCount: 20, programCount: 2 };
		mockGetSelectionFunnelStats.mockResolvedValue({ success: true, data });

		await expect(getSelectionFunnelStatsAction(language)).resolves.toEqual({ success: true, data });
		expect(mockGetSelectionFunnelStats).toHaveBeenCalledWith(language);
	});

	it.each(['', 'xx', 'en-US'])('rejects an unsupported language %s before reading the cache', async (language) => {
		await expect(getSelectionFunnelStatsAction(language)).resolves.toEqual({
			success: false,
			error: 'Invalid Storyblok language',
			status: undefined,
		});
		expect(mockGetSelectionFunnelStats).not.toHaveBeenCalled();
	});
});
