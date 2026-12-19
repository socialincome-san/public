import {
	getInteroperableWallets,
	getProviderCountryCodes,
	getProviderIconSrc,
	getProviderNeighbors,
	getProviderPayoutCountryCodes,
	isAfricanCountry,
	selectProviderCountry,
	type MobileMoneyProviderStory,
} from './mobile-money-provider.utils';

const createContent = (content: Partial<MobileMoneyProviderStory['content']> = {}): MobileMoneyProviderStory['content'] => ({
	title: 'Orange Money',
	component: 'mobileMoneyProvider',
	_uid: 'uid',
	...content,
});

const createStory = (title: string) => ({ uuid: title, content: { title } });

describe('getProviderCountryCodes', () => {
	it('reads the datasource values as country codes and drops unknown ones', () => {
		expect(getProviderCountryCodes(createContent({ countries: ['sl', 'lr', 'xx', ''] }))).toEqual(['SL', 'LR']);
	});

	it('counts a payout country that is not selected as a country', () => {
		expect(getProviderCountryCodes(createContent({ countries: ['sn', 'sl'], payoutCountries: ['sl', 'lr'] }))).toEqual([
			'SN',
			'SL',
			'LR',
		]);
	});

	it('has no countries when none are selected', () => {
		expect(getProviderCountryCodes(createContent())).toEqual([]);
	});
});

describe('getProviderPayoutCountryCodes', () => {
	it('returns the payout countries only', () => {
		expect(getProviderPayoutCountryCodes(createContent({ countries: ['sn', 'sl'], payoutCountries: ['sl'] }))).toEqual([
			'SL',
		]);
	});
});

describe('getProviderIconSrc', () => {
	const asset = (filename: string) => ({
		filename,
		id: 1,
		fieldtype: 'asset' as const,
		alt: null,
		name: '',
		title: null,
		focus: null,
	});

	it('prefers the icon over the logo', () => {
		expect(getProviderIconSrc(createContent({ logoIcon: asset('icon.svg'), logo: asset('logo.svg') }))).toBe('icon.svg');
	});

	it('falls back to the logo when the icon field is empty', () => {
		expect(getProviderIconSrc(createContent({ logoIcon: asset(''), logo: asset('logo.svg') }))).toBe('logo.svg');
	});

	it('has no source without either', () => {
		expect(getProviderIconSrc(createContent())).toBeUndefined();
	});
});

describe('isAfricanCountry', () => {
	it('tells African countries from the others', () => {
		expect(isAfricanCountry('KE')).toBe(true);
		expect(isAfricanCountry('MU')).toBe(true);
		expect(isAfricanCountry('FR')).toBe(false);
		expect(isAfricanCountry('GB')).toBe(false);
	});
});

describe('getInteroperableWallets', () => {
	const createProvider = (title: string, content: Partial<MobileMoneyProviderStory['content']>) => ({
		uuid: title,
		content: createContent({ title, ...content }),
	});
	const telecel = createProvider('Telecel Cash', { countries: ['gh'], payoutCountries: ['gh'], interoperable: true });
	const mtn = createProvider('MTN MoMo', { countries: ['gh', 'ug'] });
	const atMoney = createProvider('AT Money', { countries: ['gh'] });
	const wave = createProvider('Wave', { countries: ['sn'] });
	const providers = [telecel, mtn, wave, atMoney];

	it('lists the other providers of the payout countries by name, with the countries they share', () => {
		expect(getInteroperableWallets(telecel, providers, 'en')).toEqual([
			{ provider: atMoney, countryCodes: ['GH'] },
			{ provider: mtn, countryCodes: ['GH'] },
		]);
	});

	it('lists none for a provider that is not interoperable or pays out nowhere', () => {
		const notInteroperable = createProvider('Telecel Cash', { countries: ['gh'], payoutCountries: ['gh'] });
		const notActive = createProvider('Telecel Cash', { countries: ['gh'], interoperable: true });

		expect(getInteroperableWallets(notInteroperable, providers, 'en')).toEqual([]);
		expect(getInteroperableWallets(notActive, providers, 'en')).toEqual([]);
	});
});

describe('getProviderNeighbors', () => {
	const providers = ['Wave', 'Airtel Money', 'M-Pesa'].map(createStory);

	it('returns the alphabetical neighbors', () => {
		const neighbors = getProviderNeighbors(providers, 'M-Pesa', 'en');

		expect(neighbors?.previous.uuid).toBe('Airtel Money');
		expect(neighbors?.next.uuid).toBe('Wave');
	});

	it('wraps around at both ends', () => {
		const neighbors = getProviderNeighbors(providers, 'Wave', 'en');

		expect(neighbors?.previous.uuid).toBe('M-Pesa');
		expect(neighbors?.next.uuid).toBe('Airtel Money');
	});

	it('has no neighbors for a single provider or an unknown one', () => {
		expect(getProviderNeighbors([createStory('Wave')], 'Wave', 'en')).toBeNull();
		expect(getProviderNeighbors(providers, 'Unknown', 'en')).toBeNull();
	});
});

describe('selectProviderCountry', () => {
	it('selects the requested country, in any case', () => {
		expect(selectProviderCountry(['SL', 'LR', 'SN'], ['SL'], 'sn')).toBe('SN');
	});

	it('ignores a country the provider is not in', () => {
		expect(selectProviderCountry(['SL', 'LR'], [], 'ke')).toBeUndefined();
	});

	it('opens on the payout country', () => {
		expect(selectProviderCountry(['SN', 'SL', 'LR'], ['SL', 'LR'], undefined)).toBe('SL');
	});

	it('opens on the only country', () => {
		expect(selectProviderCountry(['ET'], [], undefined)).toBe('ET');
	});

	it('selects none of several countries without payouts', () => {
		expect(selectProviderCountry(['KE', 'TZ'], [], undefined)).toBeUndefined();
	});
});
