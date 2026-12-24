import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { RichTextRenderer } from './rich-text-renderer';

jest.mock('@storyblok/react', () => ({
	storyblokEditable: () => ({}),
}));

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

	it('renders tables and server-rendered blocks placed in the text', () => {
		const document: unknown = {
			type: 'doc',
			content: [
				text('Meet the team.'),
				{
					type: 'blok',
					attrs: {
						body: [
							{ component: 'peoplePill', _uid: 'pill', people: [] },
							{ component: 'peoplePill', _uid: 'not-rendered', people: [] },
							{
								component: 'table',
								_uid: 'table',
								table: { thead: [], tbody: [{ _uid: 'row', body: [{ _uid: 'cell', value: 'Freetown' }] }] },
							},
						],
					},
				},
			],
		};

		if (!isRichTextDoc(document)) {
			throw new Error('Invalid rich text document');
		}
		const html = renderToStaticMarkup(
			<RichTextRenderer richTextDocument={document} serverBloks={{ pill: <span>Ada Lovelace</span> }} />,
		);

		expect(html).toContain('Meet the team.');
		expect(html.match(/Ada Lovelace/g)).toHaveLength(1);
		expect(html).toContain('Freetown');
	});

	it('renders buttons, banners, videos and embeds placed in the text', () => {
		const document: unknown = {
			type: 'doc',
			content: [
				{
					type: 'blok',
					attrs: {
						body: [
							{ component: 'actionButton', _uid: 'button', text: 'Join us', url: 'https://example.org/join' },
							{
								component: 'bannerSection',
								_uid: 'banner',
								color: 'blue',
								text: { type: 'doc', content: [text('Good to know')] },
							},
							{ component: 'embeddedVideo', _uid: 'video', muxPlaybackId: 'embedded123', caption: 'Meet the team' },
							{ component: 'muxVideo', _uid: 'mux', playbackId: 'mux123', title: 'Interview' },
							{ component: 'muxVideo', _uid: 'mux-url', playbackId: 'https://player.mux.com/pasted123', title: 'Talk' },
							{ component: 'muxVideo', _uid: 'mux-empty', playbackId: ' ', title: 'Empty' },
							{
								component: 'iframeEmbed',
								_uid: 'embed',
								code: '<iframe src="https://example.org/calendar" height="400"></iframe>',
							},
						],
					},
				},
			],
		};

		if (!isRichTextDoc(document)) {
			throw new Error('Invalid rich text document');
		}
		const html = renderToStaticMarkup(
			<NextIntlClientProvider locale="en" timeZone="UTC" messages={{ 'website-journal': { banner: {} } }}>
				<RichTextRenderer richTextDocument={document} />
			</NextIntlClientProvider>,
		);

		expect(html).toContain('href="https://example.org/join"');
		expect(html).toContain('Good to know');
		expect(html).toContain('embedded123');
		expect(html).toContain('Meet the team');
		expect(html).toContain('mux123');
		expect(html).toContain('src="https://player.mux.com/pasted123?');
		expect(html.match(/player\.mux\.com/g)).toHaveLength(3);
		expect(html).toContain('src="https://example.org/calendar"');
	});
});
