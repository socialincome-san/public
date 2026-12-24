import DOMPurify from 'isomorphic-dompurify';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const newsletterDirectory = path.join(process.cwd(), 'emails', 'newsletter');
const newsletterFilenamePattern = /^(\d{4}-(?:0[1-9]|1[0-2]))-newsletter\.html$/;

export type NewsletterArchiveEntry = {
	id: string;
	title: string;
	html: string;
};

const extractNewsletterTitle = (html: string, filename: string) => {
	const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
	if (!heading) {
		throw new Error(`Newsletter ${filename} is missing its h1 title.`);
	}

	const titleFragment = DOMPurify.sanitize(heading[1], { ALLOWED_TAGS: [], RETURN_DOM_FRAGMENT: true });
	// Many headings end with a personal greeting, e.g. "Hi {{ insert first_name 'default=there' }}."
	const title = titleFragment?.textContent?.replace(/\s+Hi\s+\{\{\s*insert\s+first_name\b[^}]*\}\}\.?\s*$/i, '').trim();
	if (!title) {
		throw new Error(`Newsletter ${filename} has an empty h1 title.`);
	}

	return title;
};

const listNewsletterIds = async () =>
	(await readdir(newsletterDirectory)).flatMap((filename) => filename.match(newsletterFilenamePattern)?.[1] ?? []);

const readNewsletter = async (id: string): Promise<NewsletterArchiveEntry> => {
	const filename = `${id}-newsletter.html`;
	const html = await readFile(path.join(newsletterDirectory, filename), 'utf8');

	return { id, title: extractNewsletterTitle(html, filename), html };
};

export const getNewsletterArchiveEntries = async () => {
	const ids = await listNewsletterIds();

	return Promise.all(ids.sort((left, right) => right.localeCompare(left)).map(readNewsletter));
};

export const getNewsletterArchiveEntry = async (id: string) =>
	(await listNewsletterIds()).includes(id) ? readNewsletter(id) : null;

export const prepareNewsletterHtml = (html: string) =>
	html
		.replace(/\{\{\s*insert\s+first_name\s*'default=([^']*)'\s*\}\}/gi, (_placeholder, fallback: string) => fallback)
		.replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (anchor, attributes: string, content: string) =>
			/\bhref\s*=\s*(["'])\{\{\{\s*unsubscribe(?:_preferences)?\s*\}\}\}\1/i.test(attributes) ? content : anchor,
		)
		// Opening tags on their own: some newsletters nest links.
		.replace(
			/<a\b([^>]*)>/gi,
			(_tag, attributes: string) => `<a${attributes.replace(/\srel\s*=\s*(["']).*?\1/i, '')} rel="noopener noreferrer">`,
		)
		// Links would otherwise load inside the frame, where most sites refuse to be shown.
		.replace(/<head\b[^>]*>/i, '$&<base target="_blank">');

export const formatNewsletterDate = (id: string, locale: string) =>
	new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
		new Date(`${id}-01T00:00:00Z`),
	);
