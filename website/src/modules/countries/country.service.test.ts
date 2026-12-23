import { UserRole } from '@/generated/prisma/enums';
import type { Result } from '@/lib/result';
import type { UserSession } from '@/modules/users/user.types';

const mockIsAdmin = jest.fn();
const mockFindCountryById = jest.fn();
const mockFindPaginatedCountries = jest.fn();
const mockFindCountriesForFeasibility = jest.fn();
const mockFindUnassignedRecipientCountries = jest.fn();
const mockFindPublicCountryStats = jest.fn();
const mockCountCandidatesForLocalPartnerCountry = jest.fn();
const mockFindCountryByIsoCode = jest.fn();
const mockFindCountryAverageMonthlyIncome = jest.fn();
const mockCreateCountry = jest.fn();
const mockUpdateCountry = jest.fn();
const mockFindCountryForDeletion = jest.fn();
const mockDeleteCountry = jest.fn();

jest.mock('@/modules/users/user.service', () => ({
	isAdmin: mockIsAdmin,
}));

jest.mock('@/modules/recipients/recipient.service', () => ({
	getUnassignedRecipientCountries: mockFindUnassignedRecipientCountries,
	countCandidatesForCountry: mockCountCandidatesForLocalPartnerCountry,
}));

const mockFetchWorldBankIndicator = jest.fn();

jest.mock('@/integrations/world-bank/world-bank.integration', () => ({
	fetchWorldBankIndicator: mockFetchWorldBankIndicator,
}));

jest.mock('./country.repository.read', () => ({
	findCountryById: mockFindCountryById,
	findPaginatedCountries: mockFindPaginatedCountries,
	findCountriesForFeasibility: mockFindCountriesForFeasibility,
	findPublicCountryStats: mockFindPublicCountryStats,
	findCountryByIsoCode: mockFindCountryByIsoCode,
	findCountryAverageMonthlyIncome: mockFindCountryAverageMonthlyIncome,
	findCountryForDeletion: mockFindCountryForDeletion,
}));

jest.mock('./country.repository.write', () => ({
	createCountry: mockCreateCountry,
	updateCountry: mockUpdateCountry,
	deleteCountry: mockDeleteCountry,
}));

import {
	deleteCountry,
	getCountryAverageMonthlyIncome,
	getCountryEligibility,
	getCountryPageStats,
	getCountryStatistics,
	getPaginatedCountryTableView,
	getProgramCountryFeasibility,
} from './country.service';

const expectSuccess = <T>(result: Result<T>): T => {
	expect(result.success).toBe(true);
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const createCountry = (id: string, isoCode: string) => ({
	id,
	isoCode,
	isActive: true,
	currency: 'USD',
	defaultPayoutAmount: 32,
	microfinanceIndex: null,
	cashConditionOverride: false,
	populationCoverage: null,
	networkTechnology: null,
	mobileMoneyProviders: [],
	mobileMoneyConditionOverride: false,
	sanctions: [],
	microfinanceSourceLink: null,
	networkSourceLink: null,
	programs: [],
	_count: { programs: 0 },
});

const createCandidate = (contactCountry?: string | null, localPartnerCountry?: string | null) => ({
	contactCountry: contactCountry ?? null,
	localPartnerCountry: localPartnerCountry ?? null,
});

describe('country service', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
	});

	test('requires admin access for the country table', async () => {
		mockIsAdmin.mockResolvedValue({ success: false, error: 'Permission denied' });

		const result = await getPaginatedCountryTableView('user-1', {
			page: 1,
			pageSize: 10,
			search: '',
		});

		expect(result).toEqual({
			success: false,
			error: 'Permission denied',
			status: undefined,
		});
		expect(mockFindPaginatedCountries).not.toHaveBeenCalled();
	});

	test('returns the country average monthly income as a number', async () => {
		mockFindCountryAverageMonthlyIncome.mockResolvedValue({ averageMonthlyIncome: '8100.00' });

		expect(expectSuccess(await getCountryAverageMonthlyIncome('CH'))).toBe(8100);
		expect(mockFindCountryAverageMonthlyIncome).toHaveBeenCalledWith('CH');
	});

	test('returns null when the country has no average monthly income', async () => {
		mockFindCountryAverageMonthlyIncome.mockResolvedValue({ averageMonthlyIncome: null });

		expect(expectSuccess(await getCountryAverageMonthlyIncome('CH'))).toBeNull();
	});

	test('passes the provider filter to the country repository', async () => {
		const query = { page: 1, pageSize: 10, search: '', mobileMoneyProviderId: 'provider-1' };
		mockFindPaginatedCountries.mockResolvedValue({ countries: [], totalCount: 0 });

		await getPaginatedCountryTableView('admin-1', query);

		expect(mockFindPaginatedCountries).toHaveBeenCalledWith(query);
	});

	test('aggregates candidate counts by resolved country', async () => {
		mockFindCountriesForFeasibility.mockResolvedValue([
			createCountry('country-sl', 'SL'),
			createCountry('country-ke', 'KE'),
			createCountry('country-ug', 'UG'),
		]);
		mockFindUnassignedRecipientCountries.mockResolvedValue({
			success: true,
			data: [
				createCandidate('SL', 'KE'),
				createCandidate(null, 'KE'),
				createCandidate(undefined, 'KE'),
				createCandidate(null, null),
			],
		});

		const data = expectSuccess(await getProgramCountryFeasibility());

		expect(data.rows.find((row) => row.id === 'country-sl')?.stats.candidateCount).toBe(1);
		expect(data.rows.find((row) => row.id === 'country-ke')?.stats.candidateCount).toBe(2);
		expect(data.rows.find((row) => row.id === 'country-ug')?.stats.candidateCount).toBe(0);
	});

	test('offers only African countries for programs', async () => {
		mockFindCountriesForFeasibility.mockResolvedValue([
			createCountry('country-ch', 'CH'),
			createCountry('country-sl', 'SL'),
			createCountry('country-in', 'IN'),
		]);
		mockFindUnassignedRecipientCountries.mockResolvedValue({ success: true, data: [] });

		const data = expectSuccess(await getProgramCountryFeasibility());

		expect(data.rows.map((row) => row.id)).toEqual(['country-sl']);
	});

	test('builds the public eligibility rows from the country query alone, without counts or payout settings', async () => {
		mockFindCountriesForFeasibility.mockResolvedValue([createCountry('country-sl', 'SL')]);
		mockFindUnassignedRecipientCountries.mockResolvedValue({ success: false, error: 'Could not load candidates' });

		const rows = expectSuccess(await getCountryEligibility());

		expect(rows).toHaveLength(1);
		expect(rows[0]).not.toHaveProperty('stats');
		expect(Object.keys(rows[0].country).sort()).toEqual(['isActive', 'isoCode']);
		expect(rows[0]).toMatchObject({ id: 'country-sl' });
		expect(mockFindUnassignedRecipientCountries).not.toHaveBeenCalled();
	});

	test('counts candidates by local partner country on the country page', async () => {
		mockFindPublicCountryStats.mockResolvedValue([
			{ ...createCountry('country-sl', 'SL'), programs: [{ _count: { recipients: 4 } }], _count: { programs: 1 } },
		]);
		mockCountCandidatesForLocalPartnerCountry.mockResolvedValue({ success: true, data: 3 });

		const data = expectSuccess(await getCountryPageStats('sl'));

		expect(data).toEqual({ activeProgramsCount: 1, recipientsCount: 4, candidatesCount: 3 });
		expect(mockCountCandidatesForLocalPartnerCountry).toHaveBeenCalledWith('SL');
	});

	test('counts a country without a record as having no programs', async () => {
		mockFindPublicCountryStats.mockResolvedValue([]);
		mockCountCandidatesForLocalPartnerCountry.mockResolvedValue({ success: true, data: 0 });

		const data = expectSuccess(await getCountryPageStats('SL'));

		expect(data).toEqual({ activeProgramsCount: 0, recipientsCount: 0, candidatesCount: 0 });
	});

	test('fails the country page stats when a count fails, instead of reporting zero', async () => {
		mockFindPublicCountryStats.mockResolvedValue([
			{ ...createCountry('country-sl', 'SL'), programs: [{ _count: { recipients: 4 } }], _count: { programs: 1 } },
		]);
		mockCountCandidatesForLocalPartnerCountry.mockResolvedValue({
			success: false,
			error: 'Could not count candidates',
		});

		expect(await getCountryPageStats('SL')).toEqual({ success: false, error: 'Could not count candidates' });

		mockFindPublicCountryStats.mockRejectedValue(new Error('connection lost'));
		mockCountCandidatesForLocalPartnerCountry.mockResolvedValue({ success: true, data: 3 });

		expect(await getCountryPageStats('SL')).toMatchObject({ success: false });
	});

	test('returns all country statistics entries including null values for missing indicators', async () => {
		mockFetchWorldBankIndicator
			.mockResolvedValueOnce({ success: true, data: 8_819_794 })
			.mockResolvedValueOnce({ success: true, data: 2.04 })
			.mockResolvedValueOnce({ success: true, data: null })
			.mockResolvedValueOnce({ success: true, data: 41.5 })
			.mockResolvedValueOnce({ success: true, data: 62 });

		const entries = expectSuccess(await getCountryStatistics('SL'));

		expect(entries).toEqual([
			{ key: 'population', labelKey: 'countries-page.statistics.population', format: 'number', value: 8_819_794 },
			{ key: 'growthRate', labelKey: 'countries-page.statistics.growth-rate', format: 'percentage', value: 2.04 },
			{ key: 'literacyRate', labelKey: 'countries-page.statistics.literacy-rate', format: 'percentage', value: null },
			{ key: 'povertyLevel', labelKey: 'countries-page.statistics.poverty-level', format: 'percentage', value: 41.5 },
			{ key: 'lifeExpectancy', labelKey: 'countries-page.statistics.life-expectancy', format: 'years', value: 62 },
		]);
	});

	test('fails instead of reporting missing data when an indicator could not be loaded', async () => {
		mockFetchWorldBankIndicator.mockResolvedValue({ success: true, data: 1 });
		mockFetchWorldBankIndicator.mockResolvedValueOnce({ success: false, error: 'Could not load World Bank indicator.' });

		expect(await getCountryStatistics('SL')).toMatchObject({ success: false });
	});
});

describe('country write attribution', () => {
	const admin: UserSession = {
		type: 'user',
		id: 'admin-1',
		gender: null,
		email: null,
		firstName: 'Max',
		lastName: 'Admin',
		language: null,
		street: null,
		number: null,
		city: null,
		zip: null,
		country: null,
		role: UserRole.admin,
		activeOrganization: null,
		organizations: [],
		programs: [],
		hasAnyOperatorProgramAccess: false,
	};

	test('attributes deletes to the admin', async () => {
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
		mockFindCountryForDeletion.mockResolvedValue({ id: 'entity-1', _count: { programs: 0 } });
		mockDeleteCountry.mockResolvedValue({ id: 'entity-1' });

		await deleteCountry(admin, 'entity-1');

		expect(mockDeleteCountry).toHaveBeenCalledWith(
			{ actor: { type: 'user', id: 'admin-1', name: 'Max Admin' }, source: 'portal' },
			'entity-1',
		);
	});
});
