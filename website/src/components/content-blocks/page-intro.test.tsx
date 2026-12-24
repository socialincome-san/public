/** @jest-environment jsdom */

import type { Button, PageIntro } from '@/generated/storyblok/types/109655/storyblok-components';
import type { ComponentProps, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BlockButton } from './block-button';
import { PageIntroBlock } from './page-intro';

jest.mock('./block-button', () => ({
	hasBlockButton: (button?: Button) => Boolean(button?.label),
	BlockButton: ({ button, variant }: ComponentProps<typeof BlockButton>) => (
		<button data-variant={variant}>{button?.label}</button>
	),
}));

jest.mock('@/components/storyblok-markdown', () => ({
	StoryblokMarkdown: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

jest.mock('@/components/storyblok/rich-text/rich-text-link', () => ({
	RichTextLink: ({ href, children }: { href?: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

jest.mock('@/components/content-blocks/lottie', () => ({ LottieBlock: () => null }));

jest.mock('@/components/explainer-video/explainer-video-trigger', () => ({ ExplainerVideoTrigger: () => null }));

jest.mock('@storyblok/react', () => ({ storyblokEditable: () => ({}) }));

const button = (label: string): Button => ({ component: 'button', _uid: label, label });

const renderBlock = (fields: Record<string, unknown>) => {
	const blok: PageIntro = { component: 'pageIntro', _uid: 'intro', title: 'Programs', ...fields };
	const container = document.createElement('div');
	container.innerHTML = renderToStaticMarkup(<PageIntroBlock blok={blok} lang="en" currency="CHF" />);

	return container;
};

const buttonsOf = (container: HTMLElement) =>
	[...container.querySelectorAll('button')].map(({ textContent, dataset }) => [textContent, dataset.variant]);

describe('PageIntroBlock', () => {
	it('shows a primary button followed by a text link unless editors pick other styles', () => {
		const buttons = { button: [button('Start')], secondButton: [button('Read more')] };

		expect(buttonsOf(renderBlock(buttons))).toEqual([
			['Start', 'default'],
			['Read more', 'link'],
		]);
		expect(buttonsOf(renderBlock({ ...buttons, buttonStyle: '', secondButtonStyle: '' }))).toEqual([
			['Start', 'default'],
			['Read more', 'link'],
		]);
		expect(buttonsOf(renderBlock({ ...buttons, buttonStyle: 'outline', secondButtonStyle: 'secondary' }))).toEqual([
			['Start', 'outline'],
			['Read more', 'secondary'],
		]);
	});

	it('shows the second button on its own', () => {
		expect(buttonsOf(renderBlock({ secondButton: [button('Read more')] }))).toEqual([['Read more', 'link']]);
	});

	it('renders a description that is plain text or rich text, and skips an empty one', () => {
		const link = { type: 'text', text: 'our work', marks: [{ type: 'link', attrs: { href: '/our-work' } }] };
		const richText = { type: 'doc', content: [{ type: 'paragraph', content: [link] }] };

		expect(renderBlock({ description: 'Plain text' }).querySelector('p')?.textContent).toBe('Plain text');
		expect(renderBlock({ description: richText }).querySelector('p a')?.getAttribute('href')).toBe('/our-work');
		expect(renderBlock({ description: { type: 'doc', content: [{ type: 'paragraph' }] } }).querySelector('p')).toBeNull();
	});
});
