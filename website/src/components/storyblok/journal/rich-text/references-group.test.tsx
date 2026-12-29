import type { ReferenceArticle } from '@/generated/storyblok/types/109655/storyblok-components';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReferencesGroupBlock } from './references-group';

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));

const reference = (id: string, overrides: Partial<ReferenceArticle>): ReferenceArticle => ({
	_uid: id,
	component: 'referenceArticle',
	title: `Title ${id}`,
	...overrides,
});

const storyLink: ReferenceArticle['link'] = {
	fieldtype: 'multilink',
	linktype: 'story',
	id: 'story-uuid',
	url: '',
	cached_url: 'pages/journal/remittances',
};

const emptyLink: ReferenceArticle['link'] = { fieldtype: 'multilink', linktype: 'story', id: '', url: '', cached_url: '' };

const render = (references: ReferenceArticle[]) =>
	renderToStaticMarkup(
		<ReferencesGroupBlock _uid="group" component="referencesGroup" references={references} lang="de" currency="CHF" />,
	);

test('a single internal link makes the whole card a link in the same tab', () => {
	const markup = render([reference('a', { link: storyLink, url: 'https://example.com' })]);

	expect(markup).toMatch(/^<a [^>]*href="\/de\/chf\/journal\/remittances"/);
	expect(markup.match(/<a /g)).toHaveLength(1);
	expect(markup).not.toContain('_blank');
});

test('an empty link falls back to the older url field and opens in a new tab', () => {
	const markup = render([reference('a', { link: emptyLink, url: 'https://example.com/post' })]);

	expect(markup).toMatch(/^<a [^>]*href="https:\/\/example.com\/post"/);
	expect(markup).toContain('target="_blank"');
});

test('several links are each linked by their title', () => {
	const markup = render([reference('a', { link: storyLink }), reference('b', { url: 'https://example.com' })]);

	expect(markup).toMatch(/^<div /);
	expect(markup.match(/<a /g)).toHaveLength(2);
});

test('a reference without a usable link shows its title as text', () => {
	const markup = render([reference('a', { url: 'javascript:alert(1)' })]);

	expect(markup).toContain('Title a');
	expect(markup).not.toContain('<a ');
});
