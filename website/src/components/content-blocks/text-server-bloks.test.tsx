import type { Text } from '@/generated/storyblok/types/109655/storyblok-components';
import { renderTextServerBloks } from './text-server-bloks';

jest.mock('@/components/content-blocks/downloads-in-text', () => ({
	DownloadsInText: () => null,
}));
jest.mock('@/components/content-blocks/people-pill', () => ({
	PeoplePillBlock: () => null,
}));

const context = { lang: 'en', currency: 'CHF', circleSlug: 'operation' } as const;

describe('renderTextServerBloks', () => {
	it('renders the people pills and downloads of a text by their _uid and skips other blocks', () => {
		const pill = { component: 'peoplePill', _uid: 'pill', people: ['person-uuid'] };
		const downloads = { component: 'downloads', _uid: 'downloads', documents: ['document-uuid'] };
		const blok: Text = {
			component: 'text',
			_uid: 'text',
			content: {
				type: 'doc',
				content: [{ type: 'blok', attrs: { id: 'blok', body: [pill, downloads, { component: 'table', _uid: 'table' }] } }],
			},
		};
		const serverBloks = renderTextServerBloks(blok, context);

		expect(Object.keys(serverBloks)).toEqual(['pill', 'downloads']);
		expect(serverBloks.pill?.props).toMatchObject({ blok: pill, ...context, placement: 'article' });
		expect(serverBloks.downloads?.props).toMatchObject({ blok: downloads, lang: 'en', currency: 'CHF' });
	});

	it('returns nothing for a text without content', () => {
		expect(renderTextServerBloks({ component: 'text', _uid: 'text' }, context)).toEqual({});
	});
});
