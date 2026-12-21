import {
	filterMobileMoneyProviders,
	isActiveProvider,
	sortMobileMoneyProviders,
	sortProviderCountries,
	type MobileMoneyProviderGridItem,
} from './mobile-money-provider-grid.utils';

const countries = {
	SL: { code: 'SL', name: 'Sierra Leone' },
	LR: { code: 'LR', name: 'Liberia' },
	SN: { code: 'SN', name: 'Senegal' },
	KE: { code: 'KE', name: 'Kenya' },
	TZ: { code: 'TZ', name: 'Tanzania' },
	ET: { code: 'ET', name: 'Ethiopia' },
};

const createProvider = (
	provider: Partial<MobileMoneyProviderGridItem> & Pick<MobileMoneyProviderGridItem, 'name'>,
): MobileMoneyProviderGridItem => ({
	id: provider.name,
	operator: '',
	href: `/${provider.name}`,
	countries: [],
	payoutCountryCodes: [],
	...provider,
});

const orangeMoney = createProvider({
	name: 'Orange Money',
	operator: 'Orange S.A.',
	countries: [countries.SN, countries.SL, countries.LR],
	payoutCountryCodes: ['SL', 'LR'],
});
const mPesa = createProvider({
	name: 'M-Pesa',
	operator: 'Safaricom',
	countries: [countries.KE, countries.TZ, countries.ET],
});
const telebirr = createProvider({ name: 'Telebirr', operator: 'Ethio Telecom', countries: [countries.ET] });
const wave = createProvider({ name: 'Wave', countries: [countries.SN] });
const providers = [wave, telebirr, orangeMoney, mPesa];

const noFilter = { activeOnly: false, searchQuery: '' };

describe('isActiveProvider', () => {
	it('is active with a payout country', () => {
		expect(isActiveProvider(orangeMoney)).toBe(true);
		expect(isActiveProvider(mPesa)).toBe(false);
	});

	it('is active in a country only when Social Income pays out there', () => {
		expect(isActiveProvider(orangeMoney, 'SL')).toBe(true);
		expect(isActiveProvider(orangeMoney, 'SN')).toBe(false);
	});
});

describe('filterMobileMoneyProviders', () => {
	it('keeps every provider without a filter', () => {
		expect(filterMobileMoneyProviders(providers, noFilter)).toEqual(providers);
	});

	it('filters by country', () => {
		expect(filterMobileMoneyProviders(providers, { ...noFilter, countryCode: 'ET' })).toEqual([telebirr, mPesa]);
	});

	it('filters by active providers', () => {
		expect(filterMobileMoneyProviders(providers, { ...noFilter, activeOnly: true })).toEqual([orangeMoney]);
	});

	it('counts a provider as active in a country only when Social Income pays out there', () => {
		expect(filterMobileMoneyProviders(providers, { ...noFilter, activeOnly: true, countryCode: 'SL' })).toEqual([
			orangeMoney,
		]);
		expect(filterMobileMoneyProviders(providers, { ...noFilter, activeOnly: true, countryCode: 'SN' })).toEqual([]);
	});

	it('searches the name, the operator and the countries, ignoring case and accents', () => {
		expect(filterMobileMoneyProviders(providers, { ...noFilter, searchQuery: 'm-pesa' })).toEqual([mPesa]);
		expect(filterMobileMoneyProviders(providers, { ...noFilter, searchQuery: 'safaricom' })).toEqual([mPesa]);
		expect(filterMobileMoneyProviders(providers, { ...noFilter, searchQuery: 'sénégal' })).toEqual([wave, orangeMoney]);
	});

	it('requires every search term', () => {
		expect(filterMobileMoneyProviders(providers, { ...noFilter, searchQuery: 'orange kenya' })).toEqual([]);
		expect(filterMobileMoneyProviders(providers, { ...noFilter, searchQuery: 'orange liberia' })).toEqual([orangeMoney]);
	});
});

describe('sortMobileMoneyProviders', () => {
	it('puts the active providers first, then sorts by name', () => {
		expect(sortMobileMoneyProviders(providers, 'active', 'en')).toEqual([orangeMoney, mPesa, telebirr, wave]);
	});

	it('puts first the providers that are active in the selected country', () => {
		const afrimoney = createProvider({
			name: 'Afrimoney',
			countries: [countries.SN, countries.SL],
			payoutCountryCodes: ['SL'],
		});
		const wavePayingOut = createProvider({ name: 'Wave', countries: [countries.SN], payoutCountryCodes: ['SN'] });

		expect(sortMobileMoneyProviders([wavePayingOut, orangeMoney, afrimoney], 'active', 'en', 'SN')).toEqual([
			wavePayingOut,
			afrimoney,
			orangeMoney,
		]);
	});

	it('sorts by name alone', () => {
		expect(sortMobileMoneyProviders(providers, 'name', 'en')).toEqual([mPesa, orangeMoney, telebirr, wave]);
	});

	it('sorts by number of countries, with ties led by the active providers and then by name', () => {
		const airtel = createProvider({
			name: 'Airtel Money',
			countries: [countries.KE, countries.TZ, countries.SL, countries.LR],
		});
		const telecel = createProvider({ name: 'Telecel Cash', countries: [countries.KE], payoutCountryCodes: ['KE'] });

		expect(sortMobileMoneyProviders([...providers, airtel, telecel], 'countries', 'en')).toEqual([
			airtel,
			orangeMoney,
			mPesa,
			telecel,
			telebirr,
			wave,
		]);
	});
});

describe('sortProviderCountries', () => {
	it('puts the payout countries first, then sorts by name', () => {
		expect(sortProviderCountries(orangeMoney.countries, orangeMoney.payoutCountryCodes, 'en')).toEqual([
			countries.LR,
			countries.SL,
			countries.SN,
		]);
	});
});
