import { assetFixture, createStoryFixture, richTextFixture } from '@/lib/storyblok/story-fixture';
import type { JournalArticle } from '@/modules/journal/journal.types';
import { getArticleSearchText, matchesArticleSearch } from './article-search';

const article = createStoryFixture<JournalArticle>({
	content: {
		title: 'Cash Transfers in Sénégal',
		leadText: 'What we learned before they’re gone.',
		image: assetFixture,
		content: richTextFixture,
		component: 'article',
		_uid: 'article',
		author: createStoryFixture({
			content: {
				firstName: 'Ada',
				lastName: 'Okafor',
				fullName: 'Ada Okafor',
				avatar: assetFixture,
				component: 'person',
				_uid: 'author',
			},
		}),
		type: createStoryFixture({
			name: 'report',
			content: { value: 'Field Report', component: 'articleType', _uid: 'type' },
		}),
		tags: [createStoryFixture({ content: { value: 'Mobile Money', component: 'tag', _uid: 'tag' } })],
	},
});

describe('article search', () => {
	const searchText = getArticleSearchText(article);

	test('collects title, lead text, author, tags and article type', () => {
		for (const part of ['cash transfers', 'before they', 'ada okafor', 'mobile money', 'field report']) {
			expect(searchText).toContain(part);
		}
	});

	test.each([
		['', true],
		['   ', true],
		['CASH', true],
		['senegal', true],
		['Sénégal okafor', true],
		['money report', true],
		["they're", true],
		['they’re', true],
		['cash kenya', false],
		['unrelated', false],
	])('query "%s" matches: %s', (query, expected) => {
		expect(matchesArticleSearch(searchText, query)).toBe(expected);
	});
});
