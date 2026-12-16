import { resultOk } from '@/lib/result';
import { getCountryEligibilityAction } from '@/modules/countries/country.actions';
import { renderToStaticMarkup } from 'react-dom/server';
import { CountryEligibilityBlock, type CountryEligibilityBlok } from './country-eligibility';

jest.mock('@/modules/countries/country.actions', () => ({ getCountryEligibilityAction: jest.fn() }));
jest.mock('@/components/country-eligibility/country-page-hrefs', () => ({
	getCountryPageHrefs: jest.fn(() => Promise.resolve({})),
}));
jest.mock('@/components/country-eligibility/country-eligibility-contact', () => ({
	getCountryEligibilityContact: jest.fn(() => Promise.resolve(undefined)),
}));
jest.mock('@/components/country-eligibility/country-eligibility-intro', () => ({
	CountryEligibilityIntro: ({ headingLevel }: { headingLevel?: number }) => <div data-heading-level={headingLevel} />,
}));
jest.mock('@/components/country-eligibility/country-eligibility-table', () => ({
	CountryEligibilityTable: () => null,
}));
jest.mock('@storyblok/react', () => ({ storyblokEditable: jest.fn(() => ({})) }));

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
		jest.mocked(getCountryEligibilityAction).mockResolvedValue(resultOk([]));
	});

	it.each([
		[undefined, '2'],
		['', '2'],
		['2', '2'],
		['1', '1'],
	] as const)('renders the intro heading for headingLevel %p at level %s', async (headingLevel, expected) => {
		expect(await renderBlock({ headingLevel })).toContain(`data-heading-level="${expected}"`);
	});
});
