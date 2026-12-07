import type { Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { websiteCurrencies } from '@/lib/i18n/utils';
import { getAnnouncement, isAnnouncementActive } from './announcement';

const doc = (...content: StoryblokRichTextDoc['content']): StoryblokRichTextDoc => ({ type: 'doc', content });

const paragraph = (text: string) => doc({ type: 'paragraph', content: [{ type: 'text', text }] });

const layout = (fields: Partial<Layout> = {}): Layout => ({
	component: 'layout',
	_uid: 'layout',
	footerMenu: [],
	announcementEnabled: true,
	announcementText: paragraph('Donations until 31 December count for this tax year.'),
	...fields,
});

const announcementFor = (fields: Partial<Layout> = {}, currency: (typeof websiteCurrencies)[number] = 'CHF') => {
	const content = layout(fields);

	return getAnnouncement(content, content, 'en', currency);
};

describe('getAnnouncement', () => {
	it('is shown when it is switched on and has text', () => {
		expect(announcementFor()).toMatchObject({
			style: 'info',
			text: [{ text: 'Donations until 31 December count for this tax year.' }],
			dismissible: true,
		});
	});

	it('is not shown while switched off or without text', () => {
		expect(announcementFor({ announcementEnabled: false })).toBeUndefined();
		expect(announcementFor({ announcementEnabled: undefined })).toBeUndefined();
		expect(announcementFor({ announcementText: undefined })).toBeUndefined();
		expect(announcementFor({ announcementText: doc({ type: 'paragraph' }) })).toBeUndefined();
		expect(announcementFor({ announcementText: paragraph('   ') })).toBeUndefined();
	});

	it('is shown for every currency while none is selected', () => {
		for (const currency of websiteCurrencies) {
			expect(announcementFor({ announcementCurrencies: [] }, currency)).toBeDefined();
			expect(announcementFor({ announcementCurrencies: undefined }, currency)).toBeDefined();
		}
	});

	it('is only shown for the selected currencies', () => {
		expect(announcementFor({ announcementCurrencies: ['CHF'] }, 'CHF')).toBeDefined();
		expect(announcementFor({ announcementCurrencies: ['CHF'] }, 'EUR')).toBeUndefined();
		expect(announcementFor({ announcementCurrencies: ['CHF', 'EUR'] }, 'EUR')).toBeDefined();
		expect(announcementFor({ announcementCurrencies: ['CHF', 'EUR'] }, 'USD')).toBeUndefined();
	});

	it('reads start and end as the UTC time Storyblok delivers', () => {
		expect(announcementFor({ announcementStart: '2026-12-01 07:00', announcementEnd: '2026-12-31 22:59' })).toMatchObject({
			startsAt: Date.UTC(2026, 11, 1, 7, 0),
			endsAt: Date.UTC(2026, 11, 31, 22, 59),
		});
		expect(announcementFor({ announcementStart: '', announcementEnd: 'soon' })).toMatchObject({
			startsAt: undefined,
			endsAt: undefined,
		});
	});

	it('keeps bold and links and drops everything else, such as headings and images', () => {
		const announcement = announcementFor({
			announcementText: doc(
				{
					type: 'heading',
					attrs: { level: 1, textAlign: null },
					content: [{ type: 'text', text: 'Year-end:' }],
				},
				{
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'give ', marks: [{ type: 'italic' }] },
						{ type: 'text', text: 'now', marks: [{ type: 'bold' }] },
						{ type: 'hard_break' },
						{
							type: 'text',
							text: 'how it works',
							marks: [
								{
									type: 'link',
									attrs: { href: '/en/pages/transparency', uuid: null, anchor: null, target: null, linktype: 'story' },
								},
							],
						},
						{
							type: 'text',
							text: 'report',
							marks: [
								{
									type: 'link',
									attrs: {
										href: 'https://www.example.org/report?utm_source=banner',
										uuid: null,
										anchor: null,
										target: '_blank',
										linktype: 'url',
									},
								},
							],
						},
					],
				},
				{
					type: 'image',
					attrs: {
						id: 1,
						src: 'https://a.storyblok.com/f/1/a.png',
						alt: 'Alt',
						title: null,
						source: null,
						copyright: null,
						meta_data: null,
					},
				},
			),
		});

		expect(announcement?.text).toEqual([
			{ text: 'Year-end:' },
			{ text: ' ' },
			{ text: 'give ' },
			{ text: 'now', bold: true },
			{ text: ' ' },
			{ text: 'how it works', link: { href: '/en/chf/transparency', newTab: false } },
			{ text: 'report', link: { href: 'https://www.example.org/report?utm_source=banner', newTab: true } },
			{ text: ' ' },
		]);
	});

	it('keeps nested blocks, such as the items of a list, apart and the fragments of a word together', () => {
		const item = (...content: StoryblokRichTextDoc['content']): StoryblokRichTextDoc['content'][number] => ({
			type: 'list_item',
			content: [{ type: 'paragraph', content }],
		});
		const announcement = announcementFor({
			announcementText: doc(
				{ type: 'paragraph', content: [{ type: 'text', text: 'Year-end:' }] },
				{
					type: 'bullet_list',
					content: [
						item({ type: 'text', text: 'Donate' }),
						item({ type: 'text', text: 'to' }, { type: 'text', text: 'day', marks: [{ type: 'bold' }] }),
					],
				},
			),
		});

		expect(announcement?.text).toEqual([
			{ text: 'Year-end:' },
			{ text: ' ' },
			{ text: 'Donate' },
			{ text: ' ' },
			{ text: 'to' },
			{ text: 'day', bold: true },
		]);
	});

	it('has a button for the donation form or for a link, and none without a label or target', () => {
		const link: NonNullable<Layout['announcementLink']> = {
			fieldtype: 'multilink',
			id: '',
			linktype: 'url',
			url: 'https://www.socialincome.org/en/chf/donate?utm_campaign=year-end',
			cached_url: 'https://www.socialincome.org/en/chf/donate?utm_campaign=year-end',
		};
		const storyLink: NonNullable<Layout['announcementLink']> = {
			fieldtype: 'multilink',
			id: 'story',
			linktype: 'story',
			url: '',
			cached_url: 'pages/transparency',
			target: '_blank',
		};

		expect(
			announcementFor({ announcementButtonLabel: 'Donate', announcementButtonAction: 'donate', announcementLink: link })
				?.action,
		).toEqual({ type: 'donate', label: 'Donate' });
		expect(announcementFor({ announcementButtonLabel: ' Donate ', announcementLink: link })?.action).toEqual({
			type: 'link',
			label: 'Donate',
			href: 'https://www.socialincome.org/en/chf/donate?utm_campaign=year-end',
			newTab: false,
		});
		expect(announcementFor({ announcementButtonLabel: 'Learn more', announcementLink: storyLink })?.action).toEqual({
			type: 'link',
			label: 'Learn more',
			href: '/en/chf/transparency',
			newTab: true,
		});
		expect(announcementFor({ announcementButtonLabel: 'Donate' })?.action).toBeUndefined();
		expect(announcementFor({ announcementLink: link })?.action).toBeUndefined();
	});

	it('can only be closed while editors did not switch that off', () => {
		expect(announcementFor({ announcementDismissible: true })?.dismissible).toBe(true);
		expect(announcementFor({ announcementDismissible: false })?.dismissible).toBe(false);
	});

	it('has the same id in every language and a new one for a new text or start', () => {
		const english = layout({ announcementStart: '2026-12-01 07:00' });
		const german = layout({
			announcementStart: '2026-12-01 07:00',
			announcementText: paragraph('Spenden bis 31. Dezember.'),
		});
		const id = getAnnouncement(english, english, 'en', 'CHF')?.id;

		expect(id).toMatch(/^[0-9a-f]{12}$/);
		expect(getAnnouncement(german, english, 'de', 'CHF')?.id).toBe(id);
		expect(announcementFor({ announcementStart: '2026-12-02 07:00' })?.id).not.toBe(id);
		expect(
			announcementFor({ announcementStart: '2026-12-01 07:00', announcementText: paragraph('A new message.') })?.id,
		).not.toBe(id);
	});
});

describe('isAnnouncementActive', () => {
	const startsAt = Date.UTC(2026, 11, 1, 7, 0);
	const endsAt = Date.UTC(2026, 11, 31, 22, 59);

	it('is active from the start until the end', () => {
		expect(isAnnouncementActive({ startsAt, endsAt }, startsAt - 1)).toBe(false);
		expect(isAnnouncementActive({ startsAt, endsAt }, startsAt)).toBe(true);
		expect(isAnnouncementActive({ startsAt, endsAt }, endsAt - 1)).toBe(true);
		expect(isAnnouncementActive({ startsAt, endsAt }, endsAt)).toBe(false);
	});

	it('has no limit on a side without a date', () => {
		expect(isAnnouncementActive({}, 0)).toBe(true);
		expect(isAnnouncementActive({ startsAt }, endsAt + 1)).toBe(true);
		expect(isAnnouncementActive({ endsAt }, startsAt - 1)).toBe(true);
	});
});
