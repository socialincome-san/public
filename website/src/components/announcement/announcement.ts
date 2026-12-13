import { resolveRichTextHref } from '@/components/storyblok/rich-text/resolve-rich-text-href';
import type { Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { getWebsiteBasePath, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import { resolveStoryblokLink } from '@/lib/storyblok/storyblok-utils';
import { createHash } from 'node:crypto';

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
	action?: AnnouncementAction;
	// Milliseconds since the epoch
	startsAt?: number;
	endsAt?: number;
	dismissible: boolean;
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

const getAction = (layout: Layout, lang: WebsiteLanguage, currency: WebsiteCurrency): AnnouncementAction | undefined => {
	const label = layout.announcementButtonLabel?.trim();
	if (!label) {
		return undefined;
	}
	if (layout.announcementButtonAction === 'donate') {
		return { type: 'donate', label };
	}
	const href = resolveStoryblokLink(layout.announcementLink, lang, currency);

	return href === '#' ? undefined : { type: 'link', label, href, newTab: layout.announcementLink?.target === '_blank' };
};

/**
 * The announcement editors set on the layout story, or `undefined` when it is switched off, has no text or is not
 * meant for the currency. `layout` is in the visitor's language, where Storyblok already fell back to English for
 * untranslated fields. `defaultLayout` is the English one, which names the message the same in every language.
 */
export const getAnnouncement = (
	layout: Layout,
	defaultLayout: Layout,
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
): Announcement | undefined => {
	const text = layout.announcementText;
	if (!layout.announcementEnabled || !text || !storyblokRichtextToPlainText(text)) {
		return undefined;
	}
	const currencies = (layout.announcementCurrencies ?? []).filter(Boolean);
	if (currencies.length > 0 && !currencies.includes(currency)) {
		return undefined;
	}
	const websiteBasePath = getWebsiteBasePath(lang, currency);
	const defaultText = defaultLayout.announcementText ? storyblokRichtextToPlainText(defaultLayout.announcementText) : '';

	return {
		id: createHash('sha256')
			.update(`${defaultText || storyblokRichtextToPlainText(text)}\n${layout.announcementStart ?? ''}`)
			.digest('hex')
			.slice(0, 12),
		style: STYLES.find((style) => style === layout.announcementStyle) ?? 'info',
		text: toTextSegments(text, websiteBasePath),
		action: getAction(layout, lang, currency),
		startsAt: toTimestamp(layout.announcementStart),
		endsAt: toTimestamp(layout.announcementEnd),
		// New stories have it switched on. Unset means the field did not exist when the story was last saved.
		dismissible: layout.announcementDismissible !== false,
	};
};

export const isAnnouncementActive = ({ startsAt, endsAt }: Pick<Announcement, 'startsAt' | 'endsAt'>, time: number) =>
	(startsAt === undefined || time >= startsAt) && (endsAt === undefined || time < endsAt);
