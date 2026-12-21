import type { ArticleType, Document, Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokMultilink } from '@/generated/storyblok/types/storyblok.d.ts';
import { defaultCurrency, defaultLanguage, getWebsiteBasePath, type WebsiteCurrency } from '@/lib/i18n/utils';
import { type WebsitePageMetadata } from '@/lib/utils/metadata';
import { DEFAULT_OPEN_GRAPH_IMAGE_URL, toProductionMetadataImage, WEBSITE_ORIGIN } from '@/lib/utils/metadata-image';
import { humanizeIdentifier, slugify } from '@/lib/utils/string-utils';
import { getArticleStructuredData } from '@/lib/utils/structured-data';
import type { ISbStoryData } from '@storyblok/js';
import { DateTime } from 'luxon';
import type { ResolvedArticle } from './storyblok-article';
import { focusToObjectPosition, normalizeStoryblokFocusForImageService } from './storyblok-image-focus';
import {
	getWebsitePathTailFromStoryblokSlug,
	getWebsitePublicPath,
	WEBSITE_CIRCLE_PATH_SEGMENT,
	WEBSITE_MOBILE_MONEY_PROVIDERS_PATH,
	WEBSITE_PEOPLE_PATH_SEGMENT,
	WEBSITE_PERSON_PATH_SEGMENT,
	WEBSITE_VOLUNTEER_OPENINGS_PATH,
} from './storyblok-paths';

export const toStringArray = (value: string | number | (string | number)[] | undefined): string[] => {
	const list = Array.isArray(value) ? value : value !== undefined ? [value] : [];

	return list.map((entry) => (typeof entry === 'string' ? entry.trim() : String(entry))).filter(Boolean);
};

export const isResolvedRelation = (value: unknown): value is ISbStoryData =>
	typeof value === 'object' &&
	value !== null &&
	'content' in value &&
	typeof value.content === 'object' &&
	value.content !== null;

export const isResolvedArticle = (story: unknown): story is ISbStoryData<ResolvedArticle> => {
	if (!isResolvedRelation(story) || !isResolvedRelation(story.content.author) || !isResolvedRelation(story.content.type)) {
		return false;
	}
	const { tags } = story.content;

	return tags === undefined || tags === null || (Array.isArray(tags) && tags.every(isResolvedRelation));
};

export const getArticleTitle = (article: ISbStoryData<ResolvedArticle>) => article.content.title;

export const getArticleTypeLabel = (articleType: ISbStoryData<ArticleType>) => {
	const value = articleType.content?.value?.trim();
	if (value) {
		return value;
	}

	return articleType.name;
};

export const getPersonDisplayName = (person: ISbStoryData<Person>) =>
	`${person.content.firstName} ${person.content.lastName}`.trim() || person.content.fullName;

export const getPersonFirstName = (person: ISbStoryData<Person>) =>
	person.content.firstName?.trim() || getPersonDisplayName(person);

export const getArticleAuthors = (article: ResolvedArticle): ISbStoryData<Person>[] =>
	[
		article.author,
		// Unpublished co-authors stay unresolved uuids
		...(article.coAuthors ?? []).filter((coAuthor): coAuthor is ISbStoryData<Person> => typeof coAuthor !== 'string'),
	].filter((person, index, all) => all.findIndex((other) => other.uuid === person.uuid) === index);

// A document credits its first three authors. Storyblok doesn't resolve relations nested inside resolved relations,
// so they arrive as uuids
export const getDocumentAuthorUuids = (document: ISbStoryData<Document>) =>
	document.content.authors?.filter((author) => typeof author === 'string').slice(0, 3) ?? [];

// Year is meant to be required; until every document has one, the publish date stands in. The field is free text:
// Storyblok sends an empty one as "", and a value that doesn't start with a year counts as missing too
export const getDocumentYear = ({ content, first_published_at }: ISbStoryData<Document>) => {
	const date = [content.year, content.publishedAt, first_published_at]
		.map((value) => value?.trim() ?? '')
		.find((value) => /^\d{4}/.test(value));

	return Number((date ?? '').slice(0, 4));
};

// Several full names don't fit next to an avatar stack, so co-authored articles name authors by first name
// unless two of them share one
export const formatArticleAuthorNames = (authors: ISbStoryData<Person>[], language: string) => {
	const firstNames = authors.map(getPersonFirstName);
	const names =
		authors.length > 1 && new Set(firstNames).size === firstNames.length ? firstNames : authors.map(getPersonDisplayName);

	return new Intl.ListFormat(language, { type: 'conjunction' }).format(names);
};

export const getPersonAvatarSrc = (person: ISbStoryData<Person>) => {
	const filename = person.content.avatar?.filename;

	return filename ? formatStoryblokUrl(filename, 300, 300, person.content.avatar.focus) : null;
};

export const getPersonLinkedInUrl = (handle: string) => `https://www.linkedin.com/in/${encodeURIComponent(handle)}`;

export const getPersonGitHubUrl = (username: string) => `https://github.com/${encodeURIComponent(username)}`;

/**
 * By university uuid: the active and former volunteers linked to it. People without a volunteer status, such as
 * guest authors, are left out.
 */
export const groupVolunteersByUniversity = (persons: ISbStoryData<Person>[]): Record<string, ISbStoryData<Person>[]> =>
	persons
		.filter((person) => person.content.volunteerStatus)
		.flatMap((person) =>
			(person.content.universities ?? []).map((university) => ({
				uuid: typeof university === 'string' ? university : university.uuid,
				person,
			})),
		)
		.reduce<Record<string, ISbStoryData<Person>[]>>(
			(groups, { uuid, person }) => ({ ...groups, [uuid]: [...(groups[uuid] ?? []), person] }),
			{},
		);

// Storyblok option fields can hold a numeric datasource id as well as a string value
export const getOptionCode = (value: string | number | undefined | null): string =>
	value === undefined || value === null ? '' : String(value).trim();

export const getRoleCode = (role: Person['primaryRole']): string => getOptionCode(role);

export const getRoleLabel = (role: Person['primaryRole'], roleLabels?: Record<string, string>): string => {
	const code = getRoleCode(role);

	return code ? (roleLabels?.[code] ?? humanizeIdentifier(code)) : '';
};

export const personHasRole = (person: ISbStoryData<Person>, roleCodes: string[]): boolean => {
	const code = getRoleCode(person.content.primaryRole);

	return code.length > 0 && roleCodes.includes(code);
};

export type PersonCircle = {
	code: string;
	label: string;
	status: 'active' | 'interested';
};

// Untranslated `circles` datasource entries are labelled with the circle slug (e.g. "partnership-circle")
export const getCircleLabel = (code: string, circleLabels?: Record<string, string>): string => {
	const label = circleLabels?.[code] ?? code;

	return label === code ? humanizeIdentifier(code) : label;
};

// Active memberships first; a circle listed as both active and interested is kept once, as active
export const getPersonCircles = (
	{ activeCircleMember, interestedCircleMember }: Pick<Person, 'activeCircleMember' | 'interestedCircleMember'>,
	circleLabels?: Record<string, string>,
): PersonCircle[] => {
	const activeCodes = toStringArray(activeCircleMember);
	const activeCodeSet = new Set(activeCodes);
	const interestedCodes = toStringArray(interestedCircleMember).filter((code) => !activeCodeSet.has(code));

	return [
		...activeCodes.map((code) => ({ code, label: getCircleLabel(code, circleLabels), status: 'active' as const })),
		...interestedCodes.map((code) => ({ code, label: getCircleLabel(code, circleLabels), status: 'interested' as const })),
	];
};

export type PersonProject = {
	code: string;
	label: string;
};

export const getPersonProjects = (
	{ projects }: Pick<Person, 'projects'>,
	projectLabels?: Record<string, string>,
): PersonProject[] =>
	toStringArray(projects).map((code) => ({ code, label: projectLabels?.[code] ?? humanizeIdentifier(code) }));

export const getDimensionsFromStoryblokImageUrl = (url: string): { width?: number; height?: number } => {
	const match = /\/f\/\d+\/(\d+)x(\d+)\//.exec(url);

	return match ? { width: Number(match[1]), height: Number(match[2]) } : {};
};

export const getScaledDimensions = (url: string, maxWidth: number): { width: number; height: number } | null => {
	const original = getDimensionsFromStoryblokImageUrl(url);
	if (!original.width || !original.height) {
		return null;
	}
	if (original.width <= maxWidth) {
		return { width: original.width, height: original.height };
	}

	return { width: maxWidth, height: Math.round((original.height / original.width) * maxWidth) };
};

type ScalableStoryblokAsset = {
	filename: string;
	width?: number | null;
	height?: number | null;
};

export const getScaledAssetDimensions = (
	asset: ScalableStoryblokAsset,
	maxWidth: number,
): { width: number; height: number } => {
	const fromUrl = getScaledDimensions(asset.filename, maxWidth);
	if (fromUrl) {
		return fromUrl;
	}
	if (asset.width && asset.height) {
		return asset.width <= maxWidth
			? { width: asset.width, height: asset.height }
			: { width: maxWidth, height: Math.round((asset.height / asset.width) * maxWidth) };
	}

	return { width: maxWidth, height: maxWidth };
};

export const formatStoryblokUrl = (url: string, width: number, height: number, focus?: string | null) => {
	const crop = focus ? normalizeStoryblokFocusForImageService(focus) : 'smart';
	const ratio = width > 0 && height > 0 ? (height / width).toFixed(4) : '0';

	return `${url}?_crop=${encodeURIComponent(crop)}&_ratio=${ratio}`;
};

export const getStoryblokImageObjectPosition = (
	image?: { filename?: string | null; focus?: string | null } | null,
): string | undefined => {
	if (!image?.filename || !image.focus) {
		return undefined;
	}
	const dimensions = getDimensionsFromStoryblokImageUrl(image.filename);
	if (!dimensions.width || !dimensions.height) {
		return undefined;
	}

	return focusToObjectPosition(image.focus, dimensions.width, dimensions.height);
};

export const formatStoryblokResizeUrl = (url: string, width: number, height: number) => {
	const ratio = width > 0 && height > 0 ? (height / width).toFixed(4) : '0';

	return `${url}?_ratio=${ratio}`;
};

const formatStoryblokUrlDirect = (url: string, width: number, height: number, focus?: string | null) =>
	`${url}/m/${width}x${height}${focus ? `/filters:focal(${normalizeStoryblokFocusForImageService(focus)})` : '/smart'}`;

export const STORYBLOK_SPACE_TIMEZONE = 'Europe/Zurich';

const DATE_TIME_WITHOUT_OFFSET = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

// Luxon's parsers read the current time, which prerendering rejects outside a cache, so parse to a timestamp first.
const toDateObject = (date: string, language: string) => {
	const timestamp = Date.parse(DATE_TIME_WITHOUT_OFFSET.test(date) ? `${date.replace(' ', 'T')}Z` : date);

	return Number.isNaN(timestamp)
		? DateTime.invalid('unparsable')
		: DateTime.fromMillis(timestamp, { zone: STORYBLOK_SPACE_TIMEZONE, locale: language });
};

export const formatStoryblokDate = (date: string | null | undefined, language: string) => {
	if (!date) {
		return '';
	}
	const dateObject = toDateObject(date, language);

	return dateObject.isValid ? dateObject.toLocaleString(DateTime.DATE_FULL) : '';
};

export const formatStoryblokDateMedium = (date: string | null | undefined, language: string) => {
	if (!date) {
		return '';
	}
	const dateObject = toDateObject(date, language);

	return dateObject.isValid ? dateObject.toLocaleString(DateTime.DATE_MED) : '';
};

export const formatStoryblokMonthYear = (date: string | null | undefined, language: string) => {
	if (!date) {
		return '';
	}
	const dateObject = toDateObject(date, language);

	return dateObject.isValid ? dateObject.toLocaleString({ month: 'short', year: 'numeric' }) : '';
};

/** The year of a date field. A field that held only the year ("2024") before it became a date reads the same. */
export const getStoryblokYear = (date: string | null | undefined) => {
	const dateObject = date ? toDateObject(date.trim(), defaultLanguage) : undefined;

	return dateObject?.isValid ? String(dateObject.year) : '';
};

export type VolunteerDurationParts =
	| { unit: 'days'; days: number }
	| { unit: 'months'; months: number; isAnniversary: boolean }
	| { unit: 'years'; years: number; isAnniversary: boolean };

export const getVolunteerDurationParts = (
	date: string | null | undefined,
	language: string,
	todayMs: number,
): VolunteerDurationParts | null => {
	if (!date) {
		return null;
	}
	const dateObject = toDateObject(date, language);
	if (!dateObject.isValid) {
		return null;
	}
	const start = dateObject.startOf('day');
	const today = DateTime.fromMillis(todayMs, { zone: STORYBLOK_SPACE_TIMEZONE }).startOf('day');
	const totalDays = Math.floor(today.diff(start, 'days').days);
	if (totalDays < 0) {
		return null;
	}
	const { years, months, days } = today.diff(start, ['years', 'months', 'days']).toObject();
	const wholeYears = Math.floor(years ?? 0);
	const wholeMonths = Math.floor(months ?? 0);
	const remainderDays = Math.floor(days ?? 0);
	const totalMonths = wholeYears * 12 + wholeMonths;
	if (totalMonths < 1) {
		return { unit: 'days', days: totalDays };
	}
	if (totalMonths < 12) {
		return { unit: 'months', months: totalMonths, isAnniversary: remainderDays === 0 };
	}

	return { unit: 'years', years: wholeYears, isAnniversary: wholeMonths === 0 && remainderDays === 0 };
};

export type StoryblokPeriodStatus = 'upcoming' | 'current' | 'past';

/**
 * Where today lies in a period of whole days in the time zone of the space; the last day still counts.
 * An empty or unreadable date leaves that side of the period open.
 */
export const getStoryblokPeriodStatus = (
	start: string | null | undefined,
	end: string | null | undefined,
	todayMs: number,
): StoryblokPeriodStatus => {
	const toDay = (date: string | null | undefined) => {
		const dateObject = date ? toDateObject(date, defaultLanguage) : undefined;

		return dateObject?.isValid ? dateObject.startOf('day') : undefined;
	};
	const today = DateTime.fromMillis(todayMs, { zone: STORYBLOK_SPACE_TIMEZONE }).startOf('day');
	const startDay = toDay(start);
	const endDay = toDay(end);
	if (startDay && today < startDay) {
		return 'upcoming';
	}

	return endDay && today > endDay ? 'past' : 'current';
};

/** How long someone has volunteered, in full years, or in months during the first year. Nothing before a full month. */
export const getVolunteeringStat = (
	parts: VolunteerDurationParts | null,
): { unit: 'years' | 'months'; count: number } | null => {
	if (parts?.unit === 'years') {
		return { unit: 'years', count: parts.years };
	}

	return parts?.unit === 'months' ? { unit: 'months', count: parts.months } : null;
};

const formatStoryblokDateToIso = (date: string | null | undefined) => {
	if (!date) {
		return '';
	}
	const dateObject = toDateObject(date, defaultLanguage);

	return dateObject.isValid ? dateObject.toISO() : '';
};

const createWebsitePath = (language: string, currency: WebsiteCurrency, ...segments: string[]) => {
	const pathTail = segments.join('/');

	return `${getWebsiteBasePath(language, currency)}${pathTail ? `/${pathTail}` : ''}`;
};

export const createWebsiteJournalPath = (language: string, currency: WebsiteCurrency) =>
	createWebsitePath(language, currency, 'journal');

export const createWebsiteJournalArticleLink = (slug: string, language: string, currency: WebsiteCurrency) =>
	createWebsitePath(language, currency, 'journal', slug);

export const createWebsiteJournalTagLink = (tagSlug: string, language: string, currency: WebsiteCurrency) =>
	`${createWebsiteJournalPath(language, currency)}?tag=${encodeURIComponent(tagSlug)}`;

export const createWebsiteJournalArticleTypeLink = (articleTypeSlug: string, language: string, currency: WebsiteCurrency) =>
	`${createWebsiteJournalPath(language, currency)}?type=${encodeURIComponent(articleTypeSlug)}`;

export const createWebsitePersonLink = (slug: string, language: string, currency: WebsiteCurrency) =>
	createWebsitePath(language, currency, WEBSITE_PERSON_PATH_SEGMENT, slug);

// Circle pages are named after the datasource value, e.g. "Communication" lives at /circle/communication
export const createWebsiteCirclePath = (circleCode: string, language: string, currency: WebsiteCurrency) =>
	createWebsitePath(language, currency, WEBSITE_CIRCLE_PATH_SEGMENT, slugify(circleCode));

export const createWebsitePeoplePath = (language: string, currency: WebsiteCurrency) =>
	createWebsitePath(language, currency, WEBSITE_PEOPLE_PATH_SEGMENT);

export const createWebsiteVolunteerOpeningLink = (slug: string, language: string, currency: WebsiteCurrency) =>
	createWebsitePath(language, currency, WEBSITE_VOLUNTEER_OPENINGS_PATH, slug);

export const createWebsiteMobileMoneyProviderLink = (slug: string, language: string, currency: WebsiteCurrency) =>
	createWebsitePath(language, currency, WEBSITE_MOBILE_MONEY_PROVIDERS_PATH, slug);

export const createWebsiteMobileMoneyProvidersPath = (language: string, currency: WebsiteCurrency) =>
	createWebsitePath(language, currency, WEBSITE_MOBILE_MONEY_PROVIDERS_PATH);

export const resolveStoryblokLink = (
	link: StoryblokMultilink | undefined,
	language: string,
	currency: WebsiteCurrency,
): string => {
	if (!link) {
		return '#';
	}
	if (link.linktype === 'url') {
		return link.url || '#';
	}
	if (link.linktype === 'email') {
		const email = (link.email?.trim() || link.url.trim()).replace(/^mailto:/, '');

		return email ? `mailto:${email}` : '#';
	}
	if (link.linktype !== 'story') {
		return '#';
	}
	const cachedUrl = link.cached_url?.trim().replace(/^\/+/, '') ?? '';
	if (!cachedUrl) {
		return '#';
	}
	const withoutLanguage =
		cachedUrl.toLowerCase() === language.toLowerCase() ? '' : cachedUrl.replace(new RegExp(`^${language}/`, 'i'), '');

	return getWebsitePublicPath(language, currency, getWebsitePathTailFromStoryblokSlug(withoutLanguage));
};

const METADATA_IMAGE_WIDTH = 1200;
const METADATA_IMAGE_HEIGHT = 630;

const isStoryblokAssetUrl = (url: string) => {
	try {
		return new URL(url).hostname.endsWith('.storyblok.com');
	} catch {
		return false;
	}
};

// Without an image the page falls back to the default share image of its language. Only Storyblok's own assets can
// be cropped; an external URL is used as it is, without guessing its size.
export const getStoryblokMetadataImage = (
	asset: { filename?: string | null; focus?: string | null; alt?: string | null } | null | undefined,
	fallbackAlt?: string,
) => {
	if (!asset?.filename) {
		return undefined;
	}
	const alt = asset.alt?.trim() ? asset.alt.trim() : fallbackAlt;
	const image = isStoryblokAssetUrl(asset.filename)
		? {
				url: formatStoryblokUrlDirect(asset.filename, METADATA_IMAGE_WIDTH, METADATA_IMAGE_HEIGHT, asset.focus),
				width: METADATA_IMAGE_WIDTH,
				height: METADATA_IMAGE_HEIGHT,
			}
		: { url: asset.filename };

	return toProductionMetadataImage({ ...image, ...(alt ? { alt } : {}) }, DEFAULT_OPEN_GRAPH_IMAGE_URL);
};

const getArticleAuthorUrl = (author: ISbStoryData<Person>, language: string) =>
	`${WEBSITE_ORIGIN}${createWebsitePersonLink(author.slug, language, defaultCurrency)}`;

export const getArticlePageMetadata = (story: ISbStoryData<ResolvedArticle>, language: string) => {
	const article = story.content;
	const authors = getArticleAuthors(article);
	const tags = article.tags?.map((tag) => tag.content.value) ?? [];

	return {
		title: article.title,
		description: article.leadText,
		image: getStoryblokMetadataImage(article.image, article.title),
		keywords: tags,
		authors: authors.map((author) => ({ name: getPersonDisplayName(author) })),
		article: {
			publishedTime: formatStoryblokDateToIso(story.first_published_at) || undefined,
			modifiedTime: formatStoryblokDateToIso(story.updated_at) || undefined,
			authors: authors.map((author) => getArticleAuthorUrl(author, language)),
			section: 'Journal',
			tags,
		},
	} satisfies WebsitePageMetadata;
};

export const getArticlePageStructuredData = (
	story: ISbStoryData<ResolvedArticle>,
	language: string,
	canonicalPath: string,
) => {
	const image = getStoryblokMetadataImage(story.content.image);

	return getArticleStructuredData({
		url: `${WEBSITE_ORIGIN}${canonicalPath}`,
		headline: story.content.title,
		description: story.content.leadText?.trim(),
		image: image === undefined ? DEFAULT_OPEN_GRAPH_IMAGE_URL : typeof image === 'string' ? image : image.url,
		datePublished: formatStoryblokDateToIso(story.first_published_at),
		dateModified: formatStoryblokDateToIso(story.updated_at),
		authors: getArticleAuthors(story.content).map((author) => ({
			name: getPersonDisplayName(author),
			url: getArticleAuthorUrl(author, language),
		})),
	});
};

export const getTitleAndTextMetadata = (story: ISbStoryData<{ title?: string; text?: string }>) => ({
	title: story.content.title?.trim() ? story.content.title.trim() : story.name,
	description: story.content.text,
});

type TranslatedStoryName = { lang: string; name: string };

const isTranslatedStoryName = (value: unknown): value is TranslatedStoryName =>
	typeof value === 'object' &&
	value !== null &&
	'lang' in value &&
	'name' in value &&
	typeof value.lang === 'string' &&
	typeof value.name === 'string';

// story.name is always the default language; translated names live in translated_slugs
export const getTranslatedStoryName = (
	story: { name?: string; translated_slugs?: unknown[] | null },
	language: string,
): string | undefined =>
	story.translated_slugs
		?.filter(isTranslatedStoryName)
		.find((translation) => translation.lang === language && translation.name.trim())
		?.name.trim() ?? story.name?.trim();
