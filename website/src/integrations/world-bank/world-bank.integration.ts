import type { CountryCode } from '@/generated/prisma/enums';
import { resultFail, resultOk, type Result } from '@/lib/result';

const WORLD_BANK_BASE_URL = 'https://api.worldbank.org/v2/country';
const WORLD_BANK_RECENT_VALUE_COUNT = 10;
const WORLD_BANK_REVALIDATE_SECONDS = 60 * 60 * 24;
// The API regularly leaves requests hanging instead of failing them
const WORLD_BANK_TIMEOUT_MS = 10_000;

export const fetchWorldBankIndicator = async (
	countryCode: CountryCode,
	indicator: string,
): Promise<Result<number | null>> => {
	try {
		const query = new URLSearchParams({
			format: 'json',
			mrv: WORLD_BANK_RECENT_VALUE_COUNT.toString(),
			per_page: WORLD_BANK_RECENT_VALUE_COUNT.toString(),
		});
		const response = await fetch(
			`${WORLD_BANK_BASE_URL}/${encodeURIComponent(countryCode)}/indicator/${encodeURIComponent(indicator)}?${query.toString()}`,
			{ next: { revalidate: WORLD_BANK_REVALIDATE_SECONDS }, signal: AbortSignal.timeout(WORLD_BANK_TIMEOUT_MS) },
		);
		if (!response.ok) {
			console.error('World Bank indicator request failed', { countryCode, indicator, status: response.status });

			return resultFail('Could not load World Bank indicator.');
		}

		const payload: unknown = await response.json();

		return resultOk(extractLatestWorldBankValue(payload));
	} catch (error) {
		console.error('Could not load World Bank indicator', { countryCode, indicator, error });

		return resultFail('Could not load World Bank indicator.');
	}
};

const extractLatestWorldBankValue = (payload: unknown): number | null => {
	if (!Array.isArray(payload)) {
		return null;
	}

	const entries: unknown = payload[1];
	if (!Array.isArray(entries)) {
		return null;
	}

	const latestEntry = entries.find(hasWorldBankIndicatorValue);
	if (!latestEntry) {
		return null;
	}

	const { value } = latestEntry;
	if (typeof value === 'number' && Number.isFinite(value)) {
		return value;
	}
	if (typeof value === 'string') {
		const parsedValue = Number(value);

		return Number.isFinite(parsedValue) ? parsedValue : null;
	}

	return null;
};

const hasWorldBankIndicatorValue = (entry: unknown): entry is { value: number | string } =>
	typeof entry === 'object' &&
	entry !== null &&
	'value' in entry &&
	(typeof entry.value === 'number' || typeof entry.value === 'string');
