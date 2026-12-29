import type { ThreeColumnText } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokAsset, StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThreeColumnTextBlock } from './three-column-text';

jest.mock('@/components/storyblok/rich-text-renderer', () => ({
	RichTextRenderer: () => <p>text</p>,
}));

jest.mock('@socialincome/design-system/data-display/card/card', () => ({
	Card: ({ surface, children }: { surface: string; children: ReactNode }) => (
		<article className={surface}>{children}</article>
	),
}));

jest.mock('next/image', () => ({
	__esModule: true,
	default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}));

jest.mock('@storyblok/react', () => ({
	storyblokEditable: jest.fn(() => ({})),
}));

const text: StoryblokRichtext = { type: 'doc', content: [] };

const image = (filename: string | null): StoryblokAsset => ({
	alt: 'A market',
	fieldtype: 'asset',
	id: 1,
	filename,
	name: '',
	title: null,
	focus: null,
});

const render = (fields: Partial<ThreeColumnText> = {}) =>
	renderToStaticMarkup(
		<ThreeColumnTextBlock
			blok={{ component: 'threeColumnText', _uid: 'block', leftText: text, middleText: text, rightText: text, ...fields }}
		/>,
	);

const count = (html: string, part: string) => html.split(part).length - 1;

test('shows an image above the text of its column only', () => {
	const html = render({ middleImage: image('https://a.storyblok.com/f/109655/1200x800/a/market.jpg') });

	expect(count(html, '<img')).toBe(1);
	expect(html).toMatch(/<p>text<\/p>.*<img[^>]*alt="A market"[^>]*>.*<p>text<\/p>.*<p>text<\/p>/);
});

test('ignores an image field the editor left empty', () => {
	expect(render({ leftImage: image('') })).toBe(render());
});

test('gives each column its own card', () => {
	expect(count(render({ leftBackground: 'white', rightBackground: 'darkBlue' }), '<article')).toBe(2);
});

test('puts all columns in one card and ignores their own backgrounds', () => {
	const html = render({ sharedBackground: 'darkBlue', leftBackground: 'white', rightBackground: 'white' });

	expect(count(html, '<article')).toBe(1);
	expect(html).toContain('<article class="primary">');
	expect(count(html, '<p>text</p>')).toBe(3);
});

test('drops the outer text margins in a shared card and next to an image, but not for plain columns', () => {
	const trimmed = '[&amp;&gt;*:first-child]:mt-0';

	expect(count(render(), trimmed)).toBe(0);
	expect(count(render({ sharedBackground: 'white' }), trimmed)).toBe(3);
	expect(count(render({ leftImage: image('https://a.storyblok.com/f/109655/1200x800/a/market.jpg') }), trimmed)).toBe(3);
});
