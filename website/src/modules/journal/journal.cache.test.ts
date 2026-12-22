const mockGetJournalPersonPageData = jest.fn();

jest.mock('next/cache', () => ({ cacheLife: jest.fn(), cacheTag: jest.fn() }));
jest.mock('./journal.service', () => ({ getJournalPersonPageData: mockGetJournalPersonPageData }));

import { cacheLife } from 'next/cache';
import { getJournalPersonPageData } from './journal.cache';

const request = { lang: 'en', currency: 'CHF', slug: 'ada' } as const;
const mockPersonPage = (campaignsUnavailable: boolean) =>
	mockGetJournalPersonPageData.mockResolvedValue({ success: true, data: { campaignsUnavailable } });

beforeEach(() => jest.clearAllMocks());

test('keeps a person page without its campaigns for minutes only', async () => {
	mockPersonPage(true);

	await getJournalPersonPageData(request);

	expect(cacheLife).toHaveBeenLastCalledWith('minutes');
});

test('keeps a complete person page for the full period', async () => {
	mockPersonPage(false);

	await getJournalPersonPageData(request);

	expect(cacheLife).not.toHaveBeenCalledWith('minutes');
});
