import { resolveRichTextHref } from '@/components/storyblok/rich-text/resolve-rich-text-href';
import type { Announcement as AnnouncementBlok, Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { getWebsiteBasePath, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import { resolveStoryblokLink } from '@/lib/storyblok/storyblok-utils';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

type RichTextNode = StoryblokRichTextDoc | StoryblokRichTextDoc['content'][number];

const STYLES = ['info', 'highlight', 'urgent'] as const;

type AnnouncementLink = { href: string; newTab: boolean };

type AnnouncementTextSegment = { text: string; bold?: boolean; link?: AnnouncementLink };

type AnnouncementAction = { type: 'donate'; label: string } | ({ type: 'link'; label: string } & AnnouncementLink);

export type Announcement = {
	// Changes with the English text or the start date, so a new message is shown again after an old one was closed
	id: string;
	style: (typeof STYLES)[number];
	text: AnnouncementTextSegment[];
	// Takes the place of the text on phones
	mobileText?: AnnouncementTextSegment[];
	action?: AnnouncementAction;
	hideActionOnMobile: boolean;
	// Milliseconds since the epoch
	startsAt?: number;
	endsAt?: number;
	dismissible: boolean;
	// Upper-case ISO codes. Empty: for visitors from everywhere
	countries: string[];
};

// Storyblok delivers Date/Time fields in UTC as `YYYY-MM-DD HH:mm`, whatever time zone the editor entered them in.
// Not parsed with luxon: it reads the clock, which Next.js does not allow while prerendering a page.
const toTimestamp = (value: string | undefined) => {
	const time = value ? Date.parse(`${value.trim().replace(' ', 'T')}Z`) : Number.NaN;

	return Number.isNaN(time) ? undefined : time;
};

// Only text, bold and links survive: no headings, images or blocks, whatever was pasted into the field
const toTextSegments = (node: RichTextNode, websiteBasePath: string): AnnouncementTextSegment[] => {
	if (node.type === 'text') {
		const linkMark = node.marks?.find((mark) => mark.type === 'link');
		const href = linkMark?.attrs.href?.trim();

		return [
			{
				text: node.text,
				...(node.marks?.some((mark) => mark.type === 'bold') ? { bold: true } : {}),
				...(href
					? {
							link: {
								href: resolveRichTextHref(href, websiteBasePath, linkMark?.attrs.linktype ?? undefined),
								newTab: linkMark?.attrs.target === '_blank',
							},
						}
					: {}),
			},
		];
	}
	if (node.type === 'hard_break') {
		return [{ text: ' ' }];
	}
	if (node.type === 'emoji') {
		return [{ text: node.attrs.emoji }];
	}

	if (!('content' in node) || !node.content) {
		return [];
	}
	// The children of a paragraph or heading are fragments of one run of text, e.g. a bold syllable. Those of
	// everything else are blocks, such as paragraphs or the items of a list, which follow each other on one line.
	const separator = node.type === 'paragraph' || node.type === 'heading' ? [] : [{ text: ' ' }];

	return node.content.flatMap((child, index) => [
		...(index > 0 ? separator : []),
		...toTextSegments(child, websiteBasePath),
	]);
};

const getAction = (
	blok: AnnouncementBlok,
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
): AnnouncementAction | undefined => {
	const label = blok.buttonLabel?.trim();
	if (!label) {
		return undefined;
	}
	if (blok.buttonAction === 'donate') {
		return { type: 'donate', label };
	}
	const href = resolveStoryblokLink(blok.link, lang, currency);

	return href === '#' ? undefined : { type: 'link', label, href, newTab: blok.link?.target === '_blank' };
};

const toAnnouncement = (
	blok: AnnouncementBlok,
	defaultBlok: AnnouncementBlok,
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
): Announcement | undefined => {
	const { text } = blok;
	if (!blok.enabled || !text || !storyblokRichtextToPlainText(text)) {
		return undefined;
	}
	const currencies = (blok.currencies ?? []).filter(Boolean);
	if (currencies.length > 0 && !currencies.includes(currency)) {
		return undefined;
	}
	const plainText = storyblokRichtextToPlainText(text);
	const defaultText = defaultBlok.text ? storyblokRichtextToPlainText(defaultBlok.text) : '';
	const websiteBasePath = getWebsiteBasePath(lang, currency);

	// As segments, not as plain text, which has no emoji and no links: a translation can differ only in where it links
	const toMobileText = (mobile: AnnouncementBlok['textMobile']) => (mobile ? toTextSegments(mobile, websiteBasePath) : []);
	const mobileText = toMobileText(blok.textMobile);
	// Storyblok fills an untranslated text for phones with the English one. Next to a translated text it would put
	// English on the phones of a language that has its own text, so the translated text is shown there too. The
	// delivery does not say whether a field was translated, so a phone text written the same in both languages (a name,
	// an emoji) counts as untranslated as well.
	const isMobileTextUntranslated =
		plainText !== defaultText && isDeepStrictEqual(mobileText, toMobileText(defaultBlok.textMobile));

	return {
		id: createHash('sha256')
			.update(`${defaultText || plainText}\n${blok.start ?? ''}`)
			.digest('hex')
			.slice(0, 12),
		style: STYLES.find((style) => style === blok.style) ?? 'info',
		text: toTextSegments(text, websiteBasePath),
		...(mobileText.some((segment) => segment.text.trim()) && !isMobileTextUntranslated ? { mobileText } : {}),
		action: getAction(blok, lang, currency),
		hideActionOnMobile: blok.hideButtonMobile === true,
		startsAt: toTimestamp(blok.start),
		endsAt: toTimestamp(blok.end),
		dismissible: blok.dismissible !== false,
		// The datasource has the codes in lower case
		countries: (blok.countries ?? []).map((code) => String(code).trim().toUpperCase()).filter(Boolean),
	};
};

/**
 * The announcements editors added to the layout story, in their order, without those that are switched off, have no
 * text or are not meant for the currency. `layout` is in the visitor's language, where Storyblok already fell back to
 * English for untranslated fields. `defaultLayout` is the English one, which names a message the same in every language.
 */
export const getAnnouncements = (
	layout: Layout,
	defaultLayout: Layout,
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
): Announcement[] =>
	(layout.announcements ?? []).flatMap((blok) => {
		const defaultBlok = defaultLayout.announcements?.find(({ _uid }) => _uid === blok._uid) ?? blok;

		return toAnnouncement(blok, defaultBlok, lang, currency) ?? [];
	});

export const isAnnouncementActive = ({ startsAt, endsAt }: Pick<Announcement, 'startsAt' | 'endsAt'>, time: number) =>
	(startsAt === undefined || time >= startsAt) && (endsAt === undefined || time < endsAt);
