import { resolveRichTextHref } from './resolve-rich-text-href';

describe('resolveRichTextHref', () => {
	it('maps Storyblok story links to the page in the current language and currency', () => {
		expect(resolveRichTextHref('/pages/recipient-selection', '/en/usd')).toBe('/en/usd/recipient-selection');
		expect(resolveRichTextHref('/pages/persons/jane-doe', '/en/usd')).toBe('/en/usd/person/jane-doe');
		expect(resolveRichTextHref('pages/home', '/en/usd')).toBe('/en/usd');
		expect(resolveRichTextHref('https://www.socialincome.org/pages/persons/jane-doe', '/en/chf')).toBe(
			'/en/chf/person/jane-doe',
		);
	});

	it('strips the language folder of story links in translated content', () => {
		expect(resolveRichTextHref('/de/pages/transparency', '/de/usd')).toBe('/de/usd/transparency');
		expect(resolveRichTextHref('it/pages/policies/policies', '/it/eur')).toBe('/it/eur/policies');
		expect(resolveRichTextHref('fr/pages/home', '/fr/chf')).toBe('/fr/chf');
	});

	it('maps a link to a volunteer opening, which is kept outside the pages folder', () => {
		expect(resolveRichTextHref('/globals/volunteer-opportunities/frontend-engineer', '/en/usd')).toBe(
			'/en/usd/volunteering/openings/frontend-engineer',
		);
		expect(resolveRichTextHref('/de/globals/volunteer-opportunities/frontend-engineer', '/de/chf')).toBe(
			'/de/chf/volunteering/openings/frontend-engineer',
		);
		expect(resolveRichTextHref('/globals/faqs/how-it-works', '/en/usd')).toBe('/globals/faqs/how-it-works');
	});

	it('leaves links to stories in the openings folder that have no page as they are', () => {
		expect(resolveRichTextHref('/globals/volunteer-opportunities/archive/old-role', '/en/usd')).toBe(
			'/globals/volunteer-opportunities/archive/old-role',
		);
		expect(resolveRichTextHref('/globals/volunteer-opportunities/preview', '/en/usd')).toBe(
			'/globals/volunteer-opportunities/preview',
		);
	});

	it('renders email links as mailto', () => {
		expect(resolveRichTextHref('hello@socialincome.org', '/en/usd', 'email')).toBe('mailto:hello@socialincome.org');
		expect(resolveRichTextHref('mailto:hello@socialincome.org', '/en/usd', 'email')).toBe('mailto:hello@socialincome.org');
	});

	it('keeps other links untouched', () => {
		expect(resolveRichTextHref('/en/usd/programs', '/de/chf')).toBe('/en/usd/programs');
		expect(resolveRichTextHref('mailto:hello@socialincome.org', '/en/usd')).toBe('mailto:hello@socialincome.org');
		expect(resolveRichTextHref('https://example.org/pages/report', '/en/usd')).toBe('https://example.org/pages/report');
	});
});
