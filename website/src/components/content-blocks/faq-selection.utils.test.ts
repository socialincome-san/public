import type { Faq, Page } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { getFaqPageStructuredData } from '@/lib/utils/structured-data';
import type { ISbStoryData } from '@storyblok/js';
import { extractPageFaqStructuredDataItems } from './faq-selection.utils';

const doc = (...paragraphs: StoryblokRichtext['content']): StoryblokRichtext => ({
	type: 'doc',
	content: paragraphs,
});

const faqStory = (uuid: string, question: StoryblokRichtext, answer?: StoryblokRichtext): ISbStoryData<Faq> => ({
	id: 1,
	uuid,
	name: uuid,
	slug: uuid,
	full_slug: `globals/faqs/${uuid}`,
	created_at: '2026-01-01T00:00:00.000Z',
	published_at: '2026-01-01T00:00:00.000Z',
	first_published_at: '2026-01-01T00:00:00.000Z',
	sort_by_date: null,
	position: 0,
	tag_list: [],
	is_startpage: false,
	parent_id: null,
	meta_data: null,
	group_id: uuid,
	lang: 'de',
	alternates: [],
	content: {
		_uid: uuid,
		component: 'faq',
		question,
		...(answer ? { answer } : {}),
	},
});

describe('extractPageFaqStructuredDataItems', () => {
	it('collects all faqSelection sections including nested twoColumn blocks and builds one FAQPage schema', () => {
		const blocks: Page['content'] = [
			{
				_uid: 'intro',
				component: 'pageIntro',
				title: 'FAQ',
				description: 'Frequently asked questions',
			},
			{
				_uid: 'section-1',
				component: 'faqSelection',
				heading: 'General',
				questions: [
					'unresolved-uuid',
					faqStory(
						'q1',
						doc({ type: 'paragraph', content: [{ type: 'text', text: 'Wie funktioniert es?' }] }),
						doc({
							type: 'paragraph',
							content: [
								{ type: 'text', text: 'Spende ' },
								{ type: 'text', text: '1 %', marks: [{ type: 'bold' }] },
								{ type: 'text', text: ' deines Einkommens.' },
							],
						}),
					),
					faqStory('q-no-answer', doc({ type: 'paragraph', content: [{ type: 'text', text: 'Missing answer?' }] })),
					faqStory(
						'q-blank-answer',
						doc({ type: 'paragraph', content: [{ type: 'text', text: 'Blank answer?' }] }),
						doc({ type: 'paragraph', content: [{ type: 'text', text: '   ' }] }),
					),
				],
			},
			{
				_uid: 'cols',
				component: 'twoColumn',
				leftColumn: [
					{
						_uid: 'section-2',
						component: 'faqSelection',
						heading: 'Donations',
						questions: [
							faqStory(
								'q2',
								doc({ type: 'paragraph', content: [{ type: 'text', text: 'Sind Spenden abzugsfähig?' }] }),
								doc(
									{ type: 'paragraph', content: [{ type: 'text', text: 'Ja, in der Schweiz.' }] },
									{ type: 'paragraph', content: [{ type: 'text', text: 'Du erhältst eine Bescheinigung.' }] },
								),
							),
						],
					},
				],
				rightColumn: [],
			},
		];

		const items = extractPageFaqStructuredDataItems(blocks);

		expect(items).toEqual([
			{
				question: 'Wie funktioniert es?',
				answer: 'Spende 1 % deines Einkommens.',
			},
			{
				question: 'Sind Spenden abzugsfähig?',
				answer: 'Ja, in der Schweiz. Du erhältst eine Bescheinigung.',
			},
		]);

		expect(getFaqPageStructuredData(items)).toEqual({
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: [
				{
					'@type': 'Question',
					name: 'Wie funktioniert es?',
					acceptedAnswer: {
						'@type': 'Answer',
						text: 'Spende 1 % deines Einkommens.',
					},
				},
				{
					'@type': 'Question',
					name: 'Sind Spenden abzugsfähig?',
					acceptedAnswer: {
						'@type': 'Answer',
						text: 'Ja, in der Schweiz. Du erhältst eine Bescheinigung.',
					},
				},
			],
		});
	});
});
