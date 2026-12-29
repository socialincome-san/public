import { renderToStaticMarkup } from 'react-dom/server';
import { PaybackLinkBlock, type PaybackLinkBlok } from './payback-link';

jest.mock('@/components/donation-wizard/payback/payback-link-builder', () => ({
	PaybackLinkBuilder: ({ defaultLanguage, defaultCurrency }: { defaultLanguage: string; defaultCurrency: string }) => (
		<div data-language={defaultLanguage} data-currency={defaultCurrency} />
	),
}));
jest.mock('@storyblok/react', () => ({ storyblokEditable: jest.fn(() => ({})) }));

const renderBlock = (fields: Partial<PaybackLinkBlok>) =>
	renderToStaticMarkup(
		<PaybackLinkBlock blok={{ component: 'paybackLink', _uid: 'payback', ...fields }} lang="fr" currency="EUR" />,
	);

describe('PaybackLinkBlock', () => {
	it.each([
		[undefined, 'h2'],
		['', 'h2'],
		['2', 'h2'],
		['1', 'h1'],
	] as const)('renders the title for headingLevel %p as %s', (headingLevel, tag) => {
		expect(renderBlock({ title: 'Donation link', headingLevel })).toMatch(new RegExp(`<${tag}[^>]*>Donation link</${tag}>`));
	});

	it('shows only the form, in the language and currency of the page, without a title and text', () => {
		const html = renderBlock({});

		expect(html).toContain('data-language="fr" data-currency="EUR"');
		expect(html).not.toMatch(/<h[12]/);
	});
});
