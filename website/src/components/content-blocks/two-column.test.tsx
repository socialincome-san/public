import { TwoColumnBlock } from '@/components/content-blocks/two-column';
import type { TwoColumn } from '@/generated/storyblok/types/109655/storyblok-components';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('@storyblok/react', () => ({
	storyblokEditable: jest.fn(() => ({})),
}));

// Its Lottie player is ESM only, which Jest does not load
jest.mock('@/components/storyblok/rich-text-renderer', () => ({
	RichTextRenderer: jest.fn(() => null),
}));

const renderBlock = (fields: Partial<TwoColumn>) => {
	const blok: TwoColumn = { component: 'twoColumn', _uid: 'columns', leftColumn: [], rightColumn: [], ...fields };
	const html = renderToStaticMarkup(<TwoColumnBlock blok={blok} leftColumn={<p>Left</p>} rightColumn={<p>Right</p>} />);
	const [left, right] = html.split('<p>Left</p>');

	return { left, right };
};

test('puts only the column with a background in a card', () => {
	const { left, right } = renderBlock({ leftBackground: 'darkBlue', rightBackground: 'transparent' });

	expect(left).toContain('bg-primary');
	expect(right).not.toContain('rounded-3xl');
});

test('shows both columns without a card when no background is chosen', () => {
	const { left, right } = renderBlock({ leftBackground: '', rightBackground: undefined });

	expect(left + right).not.toContain('rounded-3xl');
});

test('sets dark text on a white card, which can sit inside a dark one', () => {
	const { left } = renderBlock({ leftBackground: 'white' });

	expect(left).toMatch(/text-foreground h-full"><div class="[^"]*bg-background/);
});
