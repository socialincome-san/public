import { fetchWorldBankIndicator } from './world-bank.integration';

describe('fetchWorldBankIndicator', () => {
	const mockFetch = jest.fn();
	const originalFetch = globalThis.fetch;

	beforeEach(() => {
		mockFetch.mockReset();
		globalThis.fetch = mockFetch;
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		jest.restoreAllMocks();
	});

	test('returns the latest value', async () => {
		mockFetch.mockResolvedValue({
			ok: true,
			json: () => Promise.resolve([{}, [{ value: null }, { value: 62 }, { value: 61 }]]),
		});

		expect(await fetchWorldBankIndicator('SL', 'SP.DYN.LE00.IN')).toEqual({ success: true, data: 62 });
	});

	test('returns null for a country without data', async () => {
		mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve([{ total: 0 }, null]) });

		expect(await fetchWorldBankIndicator('TW', 'SP.POP.TOTL')).toEqual({ success: true, data: null });
	});

	test('fails when the API is unavailable or times out', async () => {
		mockFetch.mockResolvedValueOnce({ ok: false, status: 503 });
		expect(await fetchWorldBankIndicator('SL', 'SP.POP.TOTL')).toMatchObject({ success: false });

		mockFetch.mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'));
		expect(await fetchWorldBankIndicator('SL', 'SP.POP.TOTL')).toMatchObject({ success: false });
	});
});
