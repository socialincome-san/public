import { getBioDocument } from '@/lib/storyblok/person-bio';
import { renderToStaticMarkup } from 'react-dom/server';
import { PersonBio } from './person-bio';

const text = (value: string, marks?: unknown[]) => ({ type: 'text', text: value, ...(marks ? { marks } : {}) });
const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });

const renderBio = (...content: unknown[]) =>
	renderToStaticMarkup(<PersonBio label="About Ada" bio={getBioDocument({ type: 'doc', content })} />);

describe('PersonBio', () => {
	it('keeps paragraphs, bold and italic', () => {
		const html = renderBio(
			paragraph(text('Ada leads '), text('the programs', [{ type: 'bold' }]), text('.')),
			paragraph(text('She joined in 2021', [{ type: 'italic' }])),
		);

		expect(html).toContain('<p>Ada leads <b>the programs</b>.</p><p><i>She joined in 2021</i></p>');
	});

	it('reads pasted headings, lists and colors as plain lead text', () => {
		const html = renderBio(
			{ type: 'heading', attrs: { level: 1 }, content: [text('About')] },
			{ type: 'bullet_list', content: [{ type: 'list_item', content: [paragraph(text('One'))] }] },
			paragraph(text('Red', [{ type: 'textStyle', attrs: { color: '#f00' } }])),
			{ type: 'image', attrs: { src: 'https://example.com/a.png' } },
		);

		expect(html).toContain('<p>About</p><p>One</p><p>Red</p>');
		expect(html).not.toMatch(/<(h1|ul|li|img)\b|style=/);
	});
});
