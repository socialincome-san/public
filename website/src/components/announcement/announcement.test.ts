import type { Announcement as AnnouncementBlok, Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { websiteCurrencies } from '@/lib/i18n/utils';
import { getAnnouncements, isAnnouncementActive } from './announcement';

const doc = (...content: StoryblokRichTextDoc['content']): StoryblokRichTextDoc => ({ type: 'doc', content });

const paragraph = (text: string) => doc({ type: 'paragraph', content: [{ type: 'text', text }] });

const blok = (fields: Partial<AnnouncementBlok> = {}): AnnouncementBlok => ({
	component: 'announcement',
	_uid: 'announcement',
	enabled: true,
	text: paragraph('Donations until 31 December count for this tax year.'),
	...fields,
});

const layout = (...announcements: AnnouncementBlok[]): Layout => ({
	component: 'layout',
	_uid: 'layout',
	footerMenu: [],
	announcements,
});

const announcementFor = (fields: Partial<AnnouncementBlok> = {}, currency: (typeof websiteCurrencies)[number] = 'CHF') => {
	const content = layout(blok(fields));

	return getAnnouncements(content, content, 'en', currency).at(0);
};

describe('getAnnouncements', () => {
	it('has none while editors added none', () => {
		const content: Layout = { component: 'layout', _uid: 'layout', footerMenu: [] };

		expect(getAnnouncements(content, content, 'en', 'CHF')).toEqual([]);
		expect(getAnnouncements(layout(), layout(), 'en', 'CHF')).toEqual([]);
	});

	it('keeps the order of the editors and leaves out what is switched off or for another currency', () => {
		const content = layout(
			blok({ _uid: 'ch', text: paragraph('For Switzerland.'), countries: ['ch'] }),
			blok({ _uid: 'off', text: paragraph('Switched off.'), enabled: false }),
			blok({ _uid: 'eur', text: paragraph('For euro pages.'), currencies: ['EUR'] }),
			blok({ _uid: 'fr', text: paragraph('For France.'), countries: ['fr'] }),
		);

		expect(getAnnouncements(content, content, 'en', 'CHF')).toMatchObject([
			{ text: [{ text: 'For Switzerland.' }], countries: ['CH'] },
			{ text: [{ text: 'For France.' }], countries: ['FR'] },
		]);
	});

	it('is shown when it is switched on and has text', () => {
		expect(announcementFor()).toMatchObject({
			style: 'info',
			text: [{ text: 'Donations until 31 December count for this tax year.' }],
			dismissible: true,
		});
	});

	it('is not shown while switched off or without text', () => {
		expect(announcementFor({ enabled: false })).toBeUndefined();
		expect(announcementFor({ enabled: undefined })).toBeUndefined();
		expect(announcementFor({ text: undefined })).toBeUndefined();
		expect(announcementFor({ text: doc({ type: 'paragraph' }) })).toBeUndefined();
		expect(announcementFor({ text: paragraph('   ') })).toBeUndefined();
	});

	it('is shown for every currency while none is selected', () => {
		for (const currency of websiteCurrencies) {
			expect(announcementFor({ currencies: [] }, currency)).toBeDefined();
			expect(announcementFor({ currencies: undefined }, currency)).toBeDefined();
		}
	});

	it('is only shown for the selected currencies', () => {
		expect(announcementFor({ currencies: ['CHF'] }, 'CHF')).toBeDefined();
		expect(announcementFor({ currencies: ['CHF'] }, 'EUR')).toBeUndefined();
		expect(announcementFor({ currencies: ['CHF', 'EUR'] }, 'EUR')).toBeDefined();
		expect(announcementFor({ currencies: ['CHF', 'EUR'] }, 'USD')).toBeUndefined();
	});

	it('is for visitors from everywhere while no country is selected', () => {
		expect(announcementFor()?.countries).toEqual([]);
		expect(announcementFor({ countries: [] })?.countries).toEqual([]);
		expect(announcementFor({ countries: [''] })?.countries).toEqual([]);
	});

	it('names the selected countries as the visitor country is named', () => {
		expect(announcementFor({ countries: ['ch', 'de'] })?.countries).toEqual(['CH', 'DE']);
	});

	it('reads start and end as the UTC time Storyblok delivers', () => {
		expect(announcementFor({ start: '2026-12-01 07:00', end: '2026-12-31 22:59' })).toMatchObject({
			startsAt: Date.UTC(2026, 11, 1, 7, 0),
			endsAt: Date.UTC(2026, 11, 31, 22, 59),
		});
		expect(announcementFor({ start: '', end: 'soon' })).toMatchObject({
			startsAt: undefined,
			endsAt: undefined,
		});
	});

	it('keeps bold and links and drops everything else, such as headings and images', () => {
		const announcement = announcementFor({
			text: doc(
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
			text: doc(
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
		const link: NonNullable<AnnouncementBlok['link']> = {
			fieldtype: 'multilink',
			id: '',
			linktype: 'url',
			url: 'https://www.socialincome.org/en/chf/donate?utm_campaign=year-end',
			cached_url: 'https://www.socialincome.org/en/chf/donate?utm_campaign=year-end',
		};
		const storyLink: NonNullable<AnnouncementBlok['link']> = {
			fieldtype: 'multilink',
			id: 'story',
			linktype: 'story',
			url: '',
			cached_url: 'pages/transparency',
			target: '_blank',
		};

		expect(announcementFor({ buttonLabel: 'Donate', buttonAction: 'donate', link: link })?.action).toEqual({
			type: 'donate',
			label: 'Donate',
		});
		expect(announcementFor({ buttonLabel: ' Donate ', link: link })?.action).toEqual({
			type: 'link',
			label: 'Donate',
			href: 'https://www.socialincome.org/en/chf/donate?utm_campaign=year-end',
			newTab: false,
		});
		expect(announcementFor({ buttonLabel: 'Learn more', link: storyLink })?.action).toEqual({
			type: 'link',
			label: 'Learn more',
			href: '/en/chf/transparency',
			newTab: true,
		});
		expect(announcementFor({ buttonLabel: 'Donate' })?.action).toBeUndefined();
		expect(announcementFor({ link: link })?.action).toBeUndefined();
	});

	it('has a text for phones only when editors wrote one, with its links', () => {
		expect(announcementFor()).not.toHaveProperty('mobileText');
		expect(announcementFor({ textMobile: paragraph('   ') })).not.toHaveProperty('mobileText');
		expect(
			announcementFor({
				textMobile: doc({
					type: 'paragraph',
					content: [{ type: 'emoji', attrs: { name: 'tada', emoji: '🎉', fallbackImage: '' } }],
				}),
			})?.mobileText,
		).toEqual([{ text: '🎉' }]);
		expect(
			announcementFor({
				textMobile: doc({
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'Give by 31 December. ' },
						{
							type: 'text',
							text: 'Christmas campaign',
							marks: [
								{
									type: 'link',
									attrs: {
										href: 'https://example.org/christmas',
										uuid: null,
										anchor: null,
										target: '_blank',
										linktype: 'url',
									},
								},
							],
						},
					],
				}),
			})?.mobileText,
		).toEqual([
			{ text: 'Give by 31 December. ' },
			{ text: 'Christmas campaign', link: { href: 'https://example.org/christmas', newTab: true } },
		]);
	});

	it('shows the translated text on phones while the text for phones is only in English', () => {
		const textMobile = paragraph('Give by 31 December.');
		const english = layout(blok({ textMobile }));
		const text = paragraph('Spenden bis 31. Dezember zählen für dieses Steuerjahr.');
		const mobileTextOf = (german: Layout) => getAnnouncements(german, english, 'de', 'CHF').at(0)?.mobileText;

		// Storyblok delivers the English text for phones where there is no German one
		expect(mobileTextOf(layout(blok({ text, textMobile })))).toBeUndefined();
		expect(mobileTextOf(layout(blok({ text, textMobile: paragraph('Bis 31. Dezember spenden.') })))).toEqual([
			{ text: 'Bis 31. Dezember spenden.' },
		]);
		// Nothing is translated: phones get the shorter English text, as larger screens get the English one
		expect(mobileTextOf(english)).toEqual([{ text: 'Give by 31 December.' }]);
	});

	it('keeps a text for phones that differs from the English one only in its link', () => {
		const linked = (href: string) =>
			doc({
				type: 'paragraph',
				content: [
					{
						type: 'text',
						text: 'Social Income',
						marks: [{ type: 'link', attrs: { href, uuid: null, anchor: null, target: null, linktype: 'url' } }],
					},
				],
			});
		const english = layout(blok({ textMobile: linked('https://example.org/en') }));
		const text = paragraph('Spenden bis 31. Dezember zählen für dieses Steuerjahr.');
		const mobileTextOf = (textMobile: StoryblokRichTextDoc) =>
			getAnnouncements(layout(blok({ text, textMobile })), english, 'de', 'CHF').at(0)?.mobileText;

		expect(mobileTextOf(linked('https://example.org/de'))).toEqual([
			{ text: 'Social Income', link: { href: 'https://example.org/de', newTab: false } },
		]);
		expect(mobileTextOf(linked('https://example.org/en'))).toBeUndefined();
	});

	it('hides the button on phones only when editors switched that on', () => {
		expect(announcementFor()?.hideActionOnMobile).toBe(false);
		expect(announcementFor({ hideButtonMobile: false })?.hideActionOnMobile).toBe(false);
		expect(announcementFor({ hideButtonMobile: true })?.hideActionOnMobile).toBe(true);
	});

	it('can only be closed while editors did not switch that off', () => {
		expect(announcementFor({ dismissible: true })?.dismissible).toBe(true);
		expect(announcementFor({ dismissible: false })?.dismissible).toBe(false);
	});

	it('has the same id in every language and a new one for a new text or start', () => {
		// The other one has the same start, so only the block tells which English text belongs to the German one
		const other = blok({ _uid: 'other', start: '2026-12-01 07:00', text: paragraph('For France.') });
		const english = layout(other, blok({ start: '2026-12-01 07:00' }));
		const german = layout(other, blok({ start: '2026-12-01 07:00', text: paragraph('Spenden bis 31. Dezember.') }));
		const id = getAnnouncements(english, english, 'en', 'CHF').at(1)?.id;

		expect(id).toMatch(/^[0-9a-f]{12}$/);
		expect(getAnnouncements(german, english, 'de', 'CHF').at(1)?.id).toBe(id);
		expect(getAnnouncements(german, english, 'de', 'CHF').at(0)?.id).not.toBe(id);
		expect(announcementFor({ start: '2026-12-02 07:00' })?.id).not.toBe(id);
		expect(announcementFor({ start: '2026-12-01 07:00', text: paragraph('A new message.') })?.id).not.toBe(id);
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
