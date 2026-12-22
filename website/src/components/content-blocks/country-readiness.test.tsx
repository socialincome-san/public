import { getCountryPageHrefs } from '@/components/country-eligibility/country-page-hrefs';
import type { CountryCode } from '@/generated/prisma/enums';
import messages from '@/lib/i18n/locales/en/create-program-wizard.json';
import { resultFail, resultOk } from '@/lib/result';
import { getCountryEligibilityAction, getCountryPageStatsAction } from '@/modules/countries/country.actions';
import { CountryCondition, type CountryEligibilityRow } from '@/modules/countries/country.types';
import { renderToStaticMarkup } from 'react-dom/server';
import { CountryReadinessBlock, type CountryReadinessBlok } from './country-readiness';

jest.mock('@/modules/countries/country.actions', () => ({
	getCountryEligibilityAction: jest.fn(),
	getCountryPageStatsAction: jest.fn(),
}));

jest.mock('@/components/country-eligibility/country-page-hrefs', () => ({
	getCountryPageHrefs: jest.fn(),
}));

jest.mock('@/components/create-program-wizard/create-program-button', () => ({
	CreateProgramButton: ({ label, initialCountryCode }: { label: string; initialCountryCode?: string }) => (
		<button data-country={initialCountryCode}>{label}</button>
	),
}));

jest.mock('@storyblok/react', () => ({
	storyblokEditable: jest.fn(() => ({})),
}));

jest.mock('next-intl/server', () => ({
	getMessages: jest.fn(() => Promise.resolve({ 'create-program-wizard': messages })),
	getTranslations: jest.fn((namespace: string) =>
		Promise.resolve((key: string, values?: Record<string, string | number>) =>
			namespace === 'countries' ? `Land ${key}` : `[${key}${values ? ` ${JSON.stringify(values)}` : ''}]`,
		),
	),
}));

type Feasibility = CountryEligibilityRow['cash'];

const feasibility = (
	condition: CountryCondition,
	translationKey: string,
	source?: Feasibility['details']['source'],
): Feasibility => ({ condition, details: { translationKey, translationContext: { country: 'English name' }, source } });

const row = (
	isoCode: CountryCode,
	isActive: boolean,
	overrides: Partial<CountryEligibilityRow> = {},
): CountryEligibilityRow => ({
	id: isoCode,
	country: { isoCode, isActive },
	cash: feasibility(CountryCondition.MET, 'step1.details.cash.met', { text: 'WFP', href: 'https://wfp.example' }),
	mobileMoney: feasibility(CountryCondition.MET, 'step1.details.mobile_money.not_met', {
		translationKey: 'step1.source.si_research',
	}),
	mobileNetwork: feasibility(CountryCondition.MET, 'step1.details.mobile_network.not_met_unknown'),
	sanctions: feasibility(CountryCondition.MET, 'step1.details.sanctions.met'),
	...overrides,
});

const stats = (activeProgramsCount: number, recipientsCount: number, candidatesCount: number) =>
	resultOk({ activeProgramsCount, recipientsCount, candidatesCount });

const render = async (fields: Partial<CountryReadinessBlok>, placement?: 'page' | 'article') => {
	const blok: CountryReadinessBlok = { component: 'countryReadiness', _uid: 'readiness', country: 'ke', ...fields };
	const element = await CountryReadinessBlock({ blok, lang: 'en', currency: 'CHF', placement });

	return element === null ? null : renderToStaticMarkup(element);
};

beforeEach(() => {
	jest.clearAllMocks();
	jest.mocked(getCountryEligibilityAction).mockResolvedValue(
		resultOk([
			row('KE', false),
			row('GH', true),
			row('SL', true),
			row('SD', false, {
				cash: feasibility(CountryCondition.NOT_MET, 'step1.details.cash.not_met', {
					text: 'WFP',
					href: 'https://wfp.example',
				}),
				sanctions: feasibility(CountryCondition.RESTRICTIONS_APPLY, 'step1.details.sanctions.restrictions_apply', {
					translationKey: 'step1.source.sanctions_lists',
				}),
			}),
			row('ER', false, {
				cash: feasibility(CountryCondition.NOT_MET, 'step1.details.cash.not_met'),
				mobileMoney: feasibility(CountryCondition.NOT_MET, 'step1.details.mobile_money.not_met'),
				mobileNetwork: feasibility(CountryCondition.NOT_MET, 'step1.details.mobile_network.not_met_unknown'),
				sanctions: feasibility(CountryCondition.RESTRICTIONS_APPLY, 'step1.details.sanctions.restrictions_apply'),
			}),
		]),
	);
	jest
		.mocked(getCountryPageStatsAction)
		.mockImplementation((code) => Promise.resolve(code === 'SL' ? stats(7, 1540, 35) : stats(1, 40, 0)));
	jest.mocked(getCountryPageHrefs).mockResolvedValue({ SL: '/en/chf/countries/sierra-leone' });
});

test('sums up the four conditions of the country, each with its finding and source', async () => {
	const markup = await render({ country: 'sd' });

	expect(markup).toContain('[country_readiness.headline.some {&quot;country&quot;:&quot;Land SD&quot;}]');
	expect(markup).toContain('aria-label="[step1.conditions_met_count {&quot;met&quot;:2,&quot;total&quot;:4}]"');
	expect(markup).toContain('2/4');
	// The finding names the country in the visitor's language, not as the service wrote it
	expect(markup).toContain('[step1.details.cash.not_met {&quot;country&quot;:&quot;Land SD&quot;}]');
	expect(markup).toContain('[step1.condition.restrictions_apply]: </span>[country_readiness.criteria.sanctions]');
	expect(markup).toContain('[step1.source.sanctions_lists]');
	expect(markup).toContain('[step1.source.si_research]');
	expect(markup).toContain('href="https://wfp.example"');
});

test('words the headline by how many conditions are met', async () => {
	expect(await render({ country: 'ke' })).toContain('[country_readiness.headline.all ');
	expect(await render({ country: 'er' })).toContain('[country_readiness.headline.none ');
});

test('ends with how to start a program where we are active', async () => {
	const markup = await render({ country: 'sl' });

	expect(markup).toContain(
		'[country_readiness.start_here_with_candidates {&quot;country&quot;:&quot;Land SL&quot;,&quot;count&quot;:35}]',
	);
	expect(markup).toContain('<button data-country="SL">[country_readiness.start]</button>');
	expect(markup).not.toContain('country_readiness.inactive_title');
	expect(getCountryPageStatsAction).toHaveBeenCalledTimes(1);

	expect(await render({ country: 'gh' })).toContain(
		'[country_readiness.start_here {&quot;country&quot;:&quot;Land GH&quot;}]',
	);
});

test('says where we are not active and offers the active countries instead, those with candidates first', async () => {
	const markup = (await render({ country: 'ke' })) ?? '';

	expect(markup).toContain('[country_readiness.inactive_title]');
	expect(markup).toContain('[country_readiness.alternatives_label]');
	expect(markup.indexOf('Land SL')).toBeLessThan(markup.indexOf('Land GH'));
	expect(markup).toContain('href="/en/chf/countries/sierra-leone"');
	expect(markup).toContain('1,540');
	expect(markup).toContain('[step1.candidates_ready_to_enroll {&quot;count&quot;:35}]');
	expect(markup).toContain('[step1.no_candidates]');
	// Each card starts the wizard with its own country
	expect(markup.match(/<button data-country="(\w+)">/g)).toEqual([
		'<button data-country="SL">',
		'<button data-country="GH">',
	]);
});

test('leaves out counts that could not be loaded instead of showing zeros', async () => {
	jest
		.mocked(getCountryPageStatsAction)
		.mockImplementation((code) =>
			Promise.resolve(code === 'SL' ? resultFail('Could not count candidates') : stats(1, 40, 0)),
		);

	const markup = (await render({ country: 'ke' })) ?? '';

	expect(markup.indexOf('Land GH')).toBeLessThan(markup.indexOf('Land SL'));
	expect(markup).toContain('[country_readiness.start_here {&quot;country&quot;:&quot;Land SL&quot;}]');
	expect(markup.match(/\[step1\.programs\]/g)).toHaveLength(1);
	expect(markup.match(/\[step1\.no_candidates\]/g)).toHaveLength(1);
	expect(markup).toContain('<button data-country="SL">');

	const active = await render({ country: 'sl' });

	expect(active).toContain('[country_readiness.start_here {&quot;country&quot;:&quot;Land SL&quot;}]');
});

test('can leave out how to start a program, but still says where we are not active', async () => {
	const inactive = await render({ country: 'ke', showStartProgram: false });

	expect(inactive).toContain('[country_readiness.inactive_title]');
	expect(inactive).not.toContain('country_readiness.alternatives_label');
	expect(inactive).not.toContain('<button');

	const active = await render({ country: 'sl', showStartProgram: false });

	expect(active).not.toContain('<button');
	expect(active).not.toContain('country_readiness.start_here');
	expect(getCountryPageStatsAction).not.toHaveBeenCalled();
});

test('can show only the conditions and their status', async () => {
	const markup = await render({ country: 'sd', showDetails: false });

	expect(markup).toContain('[country_readiness.criteria.cash]');
	expect(markup).not.toContain('step1.details');
	expect(markup).not.toContain('step1.source');
	expect(markup).not.toContain('wfp.example');
});

test('shows nothing without a reviewed country and a notice while the data cannot be loaded', async () => {
	expect(await render({ country: '' })).toBeNull();
	expect(await render({ country: 'not-a-country' })).toBeNull();
	// A country, but not one of the reviewed ones
	expect(await render({ country: 'ch' })).toBeNull();

	jest.mocked(getCountryEligibilityAction).mockResolvedValue(resultFail('Could not fetch country eligibility'));

	expect(await render({ country: 'ke' })).toContain('[country_eligibility_page.unavailable]');
});

test('is narrow unless set to wide, on a page as in the text column of an article', async () => {
	expect(await render({}, 'page')).toContain('max-w-2xl');
	expect(await render({ wide: true }, 'page')).not.toContain('max-w-2xl');
	expect(await render({}, 'article')).toContain('<div class="not-prose my-10 leading-normal">');
	expect(await render({ wide: true }, 'article')).toContain('lg:max-w-[800px]');
});

test('leaves out countries outside Africa, on the card and among the alternatives', async () => {
	jest.mocked(getCountryEligibilityAction).mockResolvedValue(resultOk([row('CH', true), row('KE', false), row('SL', true)]));

	expect(await render({ country: 'ch' })).toBeNull();

	const markup = await render({ country: 'ke' });
	expect(markup).toContain('data-country="SL"');
	expect(markup).not.toContain('data-country="CH"');
});
