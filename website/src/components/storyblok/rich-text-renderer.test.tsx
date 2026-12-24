import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { RichTextRenderer } from './rich-text-renderer';

jest.mock('@/components/content-blocks/lottie', () => ({
	LottieBlock: () => null,
}));

const text = (value: string) => ({ type: 'paragraph', content: [{ type: 'text', text: value }] });

// The generated type requires attrs on table cells, which the content from Storyblok does not always have
const isRichTextDoc = (value: unknown): value is StoryblokRichTextDoc =>
	typeof value === 'object' && value !== null && 'type' in value && value.type === 'doc';

describe('RichTextRenderer', () => {
	// Policies created through the Management API store table cells without attrs
	it('renders a table whose cells have no attrs', () => {
		const document: unknown = {
			type: 'doc',
			content: [
				{
					type: 'table',
					content: [
						{ type: 'tableRow', content: [{ type: 'tableHeader', content: [text('Cookie')] }] },
						{ type: 'tableRow', content: [{ type: 'tableCell', content: [text('session')] }] },
					],
				},
			],
		};

		if (!isRichTextDoc(document)) {
			throw new Error('Invalid rich text document');
		}
		const html = renderToStaticMarkup(<RichTextRenderer richTextDocument={document} />);

		expect(html).toContain('<table');
		expect(html).toContain('Cookie');
		expect(html).toContain('session');
	});

	it('starts subheadings at h2 and sizes them below a page title', () => {
		const heading = (level: number, value: string) => ({
			type: 'heading',
			attrs: { level, textAlign: null },
			content: [{ type: 'text', text: value }],
		});
		const document: unknown = { type: 'doc', content: [heading(3, 'The role'), heading(4, 'Tasks'), text('Build.')] };

		if (!isRichTextDoc(document)) {
			throw new Error('Invalid rich text document');
		}
		const sections = renderToStaticMarkup(<RichTextRenderer richTextDocument={document} />);
		const subheadings = renderToStaticMarkup(<RichTextRenderer richTextDocument={document} headings="subheadings" />);

		expect(sections).toContain('<h3 class="text-3xl');
		expect(subheadings).toContain('<h2 class="text-2xl');
		expect(subheadings).toContain('<h3 class="text-xl');
		expect(subheadings).toContain('Build.');
	});

	it('keeps the levels of subheadings nested in a quote', () => {
		const heading = (level: number, value: string) => ({
			type: 'heading',
			attrs: { level, textAlign: null },
			content: [{ type: 'text', text: value }],
		});
		const document: unknown = {
			type: 'doc',
			content: [text('Intro.'), { type: 'blockquote', content: [heading(3, 'The role'), heading(4, 'Tasks')] }],
		};

		if (!isRichTextDoc(document)) {
			throw new Error('Invalid rich text document');
		}
		const html = renderToStaticMarkup(<RichTextRenderer richTextDocument={document} headings="subheadings" />);

		expect(html).toContain('<h2 class="text-2xl');
		expect(html).toContain('<h3 class="text-xl');
	});

	it('renders an embedded video', () => {
		const document: unknown = {
			type: 'doc',
			content: [
				{
					type: 'blok',
					attrs: {
						id: 'video',
						body: [{ _uid: 'video', component: 'embeddedVideo', muxPlaybackId: 'abc123', caption: 'Meet the team' }],
					},
				},
			],
		};

		if (!isRichTextDoc(document)) {
			throw new Error('Invalid rich text document');
		}
		const html = renderToStaticMarkup(
			<NextIntlClientProvider
				locale="de"
				timeZone="UTC"
				messages={{ 'website-common': { 'embedded-video': { 'player-label': 'Videoplayer' } } }}
			>
				<RichTextRenderer richTextDocument={document} />
			</NextIntlClientProvider>,
		);

		expect(html).toContain('aria-label="Videoplayer"');
		expect(html).toContain('poster="https://image.mux.com/abc123/thumbnail.webp?width=1280"');
		expect(html).not.toContain('player.mux.com');
		expect(html).toContain('Meet the team');
	});
});
