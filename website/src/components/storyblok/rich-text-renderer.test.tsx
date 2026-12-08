import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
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
});
