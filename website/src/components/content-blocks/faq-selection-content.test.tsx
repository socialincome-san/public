/** @jest-environment jsdom */

import type { FaqItem } from '@/components/content-blocks/faq-selection.utils';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaqSelectionContent } from './faq-selection-content';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

jest.mock('@/components/content-blocks/lottie', () => ({
	LottieBlock: () => null,
}));

const paragraphDoc = (text: string): StoryblokRichtext => ({
	type: 'doc',
	content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

const faqItems: FaqItem[] = [
	{
		id: 'faq-1',
		question: paragraphDoc('How does Social Income work?'),
		answer: paragraphDoc('Contributors donate 1% of their income for direct mobile transfers.'),
	},
	{
		id: 'faq-2',
		question: paragraphDoc('Where do donations go?'),
		answer: paragraphDoc('Donations fund unconditional cash transfers in partner countries.'),
	},
];

describe('FaqSelectionContent', () => {
	it('renders all collapsed answers in the initial HTML while hiding them with CSS', () => {
		const html = renderToStaticMarkup(<FaqSelectionContent heading="FAQ" items={faqItems} />);

		expect(html).toContain('How does Social Income work?');
		expect(html).toContain('Contributors donate 1% of their income for direct mobile transfers.');
		expect(html).toContain('Where do donations go?');
		expect(html).toContain('Donations fund unconditional cash transfers in partner countries.');

		const container = document.createElement('div');
		container.innerHTML = html;
		const regions = Array.from(container.querySelectorAll('[role="region"]'));

		expect(regions).toHaveLength(2);
		for (const region of regions) {
			expect(region.getAttribute('data-state')).toBe('closed');
			expect(region.className).toContain('data-[state=closed]:hidden');
		}
	});

	it('opens and closes questions while keeping collapsed answers mounted in the DOM', () => {
		const container = document.createElement('div');
		document.body.appendChild(container);
		const root = createRoot(container);

		try {
			act(() => {
				root.render(<FaqSelectionContent heading="FAQ" items={faqItems} />);
			});

			const triggers = Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'));
			const regions = Array.from(container.querySelectorAll<HTMLElement>('[role="region"]'));

			expect(triggers).toHaveLength(2);
			expect(regions).toHaveLength(2);
			expect(triggers[0]?.getAttribute('aria-expanded')).toBe('false');
			expect(regions[0]?.getAttribute('data-state')).toBe('closed');
			expect(regions[0]?.textContent).toContain('Contributors donate 1% of their income');

			act(() => {
				triggers[0]?.click();
			});

			expect(triggers[0]?.getAttribute('aria-expanded')).toBe('true');
			expect(regions[0]?.getAttribute('data-state')).toBe('open');
			expect(regions[1]?.getAttribute('data-state')).toBe('closed');
			expect(regions[1]?.textContent).toContain('Donations fund unconditional cash transfers');

			act(() => {
				triggers[0]?.click();
			});

			expect(triggers[0]?.getAttribute('aria-expanded')).toBe('false');
			expect(regions[0]?.getAttribute('data-state')).toBe('closed');
			expect(regions[0]?.textContent).toContain('Contributors donate 1% of their income');
		} finally {
			act(() => {
				root.unmount();
			});
			container.remove();
		}
	});
});
