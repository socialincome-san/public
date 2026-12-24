import { renderToStaticMarkup } from 'react-dom/server';
import { CountryEligibilityIntro } from './country-eligibility-intro';

jest.mock('next-intl/server', () => ({
	getTranslations: jest.fn(() => {
		const t = (key: string) => `[${key}]`;

		return Promise.resolve(Object.assign(t, { rich: t }));
	}),
}));

test.each([
	['africa', 'lead'],
	['asia', 'lead_general'],
	['', 'lead_general'],
	[undefined, 'lead_general'],
] as const)('introduces the countries of continent %p with the text %s', async (continent, key) => {
	const markup = renderToStaticMarkup(await CountryEligibilityIntro({ rows: [], continent }));

	expect(markup).toContain(`[country_eligibility_page.${key}]`);
});
