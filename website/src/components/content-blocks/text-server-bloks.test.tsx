import type { Text } from '@/generated/storyblok/types/109655/storyblok-components';
import { renderTextServerBloks } from './text-server-bloks';

jest.mock('@/components/content-blocks/people-pill', () => ({
	PeoplePillBlock: () => null,
}));

const context = { lang: 'en', currency: 'CHF', circleSlug: 'operation' } as const;

describe('renderTextServerBloks', () => {
	it('renders the people pills of a text by their _uid and skips other blocks', () => {
		const pill = { component: 'peoplePill', _uid: 'pill', people: ['person-uuid'] };
		const blok: Text = {
			component: 'text',
			_uid: 'text',
			content: {
				type: 'doc',
				content: [{ type: 'blok', attrs: { id: 'blok', body: [pill, { component: 'table', _uid: 'table' }] } }],
			},
		};
		const serverBloks = renderTextServerBloks(blok, context);

		expect(Object.keys(serverBloks)).toEqual(['pill']);
		expect(serverBloks.pill?.props).toMatchObject({ blok: pill, ...context, placement: 'article' });
	});

	it('returns nothing for a text without content', () => {
		expect(renderTextServerBloks({ component: 'text', _uid: 'text' }, context)).toEqual({});
	});
});
