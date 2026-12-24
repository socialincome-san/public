import type { CountryCode } from '@/generated/prisma/enums';
import { resultOk } from '@/lib/result';
import { getCountryEligibilityAction } from '@/modules/countries/country.actions';
import { CountryCondition, type CountryEligibilityRow } from '@/modules/countries/country.types';
import { renderToStaticMarkup } from 'react-dom/server';
import { CountryEligibilityBlock, type CountryEligibilityBlok } from './country-eligibility';

type RowsProps = { rows: CountryEligibilityRow[] };

jest.mock('@/modules/countries/country.actions', () => ({ getCountryEligibilityAction: jest.fn() }));
jest.mock('@/components/country-eligibility/country-page-hrefs', () => ({
	getCountryPageHrefs: jest.fn(() => Promise.resolve({})),
}));
jest.mock('@/components/country-eligibility/country-eligibility-contact', () => ({
	getCountryEligibilityContact: jest.fn(() => Promise.resolve(undefined)),
}));
jest.mock('@/components/country-eligibility/country-eligibility-intro', () => ({
	CountryEligibilityIntro: ({ rows, headingLevel }: RowsProps & { headingLevel?: number }) => (
		<div data-heading-level={headingLevel}>intro:{rows.map(({ id }) => id).join()}</div>
	),
}));
jest.mock('@/components/country-eligibility/country-eligibility-table', () => ({
	CountryEligibilityTable: ({ rows }: RowsProps) => <p>table:{rows.map(({ id }) => id).join()}</p>,
}));
jest.mock('@storyblok/react', () => ({ storyblokEditable: jest.fn(() => ({})) }));

const met: CountryEligibilityRow['cash'] = { condition: CountryCondition.MET, details: { translationKey: 'met' } };

const row = (isoCode: CountryCode): CountryEligibilityRow => ({
	id: isoCode,
	country: { isoCode, isActive: false },
	cash: met,
	mobileMoney: met,
	mobileNetwork: met,
	sanctions: met,
});

const renderBlock = async (fields: Partial<CountryEligibilityBlok>) =>
	renderToStaticMarkup(
		await CountryEligibilityBlock({
			blok: { component: 'countryEligibility', _uid: 'eligibility', showIntro: true, ...fields },
			lang: 'en',
			currency: 'USD',
		}),
	);

describe('CountryEligibilityBlock', () => {
	beforeEach(() => {
		jest.mocked(getCountryEligibilityAction).mockResolvedValue(resultOk([row('CH'), row('SL'), row('IN'), row('KE')]));
	});

	it.each([
		[undefined, '2'],
		['', '2'],
		['2', '2'],
		['1', '1'],
	] as const)('renders the intro heading for headingLevel %p at level %s', async (headingLevel, expected) => {
		expect(await renderBlock({ headingLevel })).toContain(`data-heading-level="${expected}"`);
	});

	it('shows only the countries of the chosen continent, in the intro and the table', async () => {
		const markup = await renderBlock({ continent: 'africa' });

		expect(markup).toContain('intro:SL,KE<');
		expect(markup).toContain('table:SL,KE<');
	});

	it.each([undefined, ''] as const)('shows all countries for continent %p', async (continent) => {
		expect(await renderBlock({ continent })).toContain('table:CH,SL,IN,KE<');
	});
});
