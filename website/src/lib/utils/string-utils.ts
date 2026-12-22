import { format } from 'date-fns';
import {
	CAMEL_CASE_BOUNDARY_REGEX,
	LEADING_TRAILING_DASHES_REGEX,
	NON_ALPHANUMERIC_DASH_REGEX,
	TITLE_CASE_UNDERSCORE_REGEX,
	UNDERSCORE_DASH_SEQUENCE_REGEX,
	UNDERSCORE_REGEX,
	WHITESPACE_SPLIT_REGEX,
} from './regex';

const LOCALE_APOSTROPHE_REGEX = /['\u2018\u2019\u02BC]/g;

const normalizeIntlOutput = (value: string): string => {
	return value.replace(LOCALE_APOSTROPHE_REGEX, ',');
};

// Our fonts draw this space, used by French grouping, with almost no width, so 1 280 would read as 1280
const NARROW_NO_BREAK_SPACE_REGEX = /\u202F/g;

const normalizeCurrencyOutput = (value: string): string => {
	return value.replace(NARROW_NO_BREAK_SPACE_REGEX, '\u00A0');
};

// CHF follows the Swiss convention of each language (CHF 3'788, 3'788 CHF); other currencies follow the language
const getCurrencyLocale = (currency: string, locale: string): string => {
	return currency === 'CHF' ? `${new Intl.Locale(locale).language}-CH` : locale;
};

// For settings such as "a@example.org, b@example.org": trimmed, without empty entries or duplicates.
export const parseCommaSeparatedList = (value: string | undefined): string[] => [
	...new Set(
		(value ?? '')
			.split(',')
			.map((entry) => entry.trim())
			.filter(Boolean),
	),
];

// Lower case, without accents and with plain apostrophes, so "senegal" finds "Sénégal" and "they're" finds "they’re"
export const normalizeSearchText = (value: string): string =>
	value
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.replace(/[\u2018\u2019\u02BC]/g, "'")
		.toLowerCase();

export const slugify = (value: string): string => {
	return value.toLowerCase().trim().replace(NON_ALPHANUMERIC_DASH_REGEX, '-').replace(LEADING_TRAILING_DASHES_REGEX, '');
};

export const formatCurrency = (value: number): string => {
	return new Intl.NumberFormat('de-CH', {
		style: 'currency',
		currency: 'CHF',
		maximumFractionDigits: 0,
	}).format(value);
};

export const formatCurrencyLocale = (
	amount: number,
	currency: string,
	locale: string,
	options: {
		minimumFractionDigits?: number;
		maximumFractionDigits?: number;
		compactThreshold?: number;
		compactLocale?: string;
		compactMaximumFractionDigits?: number;
		// 'code' writes USD instead of $
		currencyDisplay?: 'symbol' | 'code';
	} = {},
): string => {
	const {
		minimumFractionDigits = 0,
		maximumFractionDigits = 0,
		compactThreshold = Number.POSITIVE_INFINITY,
		compactLocale = 'en',
		compactMaximumFractionDigits = 1,
		currencyDisplay = 'symbol',
	} = options;

	if (Math.abs(amount) >= compactThreshold) {
		try {
			return normalizeCurrencyOutput(
				new Intl.NumberFormat(compactLocale, {
					style: 'currency',
					currency,
					currencyDisplay,
					notation: 'compact',
					compactDisplay: 'short',
					maximumFractionDigits: compactMaximumFractionDigits,
				}).format(amount),
			);
		} catch {
			// Fallback to regular currency formatting below.
		}
	}

	const currencyLocale = getCurrencyLocale(currency, locale);

	try {
		return normalizeCurrencyOutput(
			new Intl.NumberFormat(currencyLocale, {
				style: 'currency',
				currency,
				currencyDisplay,
				minimumFractionDigits,
				maximumFractionDigits,
			}).format(amount),
		);
	} catch {
		const num = normalizeCurrencyOutput(
			new Intl.NumberFormat(currencyLocale, { minimumFractionDigits, maximumFractionDigits }).format(amount),
		);

		return `${num} ${currency}`;
	}
};

export const humanize = (value: string): string => {
	return value.replace(UNDERSCORE_REGEX, ' ');
};

export const humanizeIdentifier = (value: string): string => {
	return value
		.replace(CAMEL_CASE_BOUNDARY_REGEX, '$1 $2')
		.replace(UNDERSCORE_DASH_SEQUENCE_REGEX, ' ')
		.trim()
		.split(WHITESPACE_SPLIT_REGEX)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
};

export const titleCase = (value: string): string => {
	return value.replace(TITLE_CASE_UNDERSCORE_REGEX, (_s: string, c?: string, d?: string) =>
		c ? c.toUpperCase() : ` ${d?.toUpperCase() ?? ''}`,
	);
};

// Chicago Manual of Style: articles, coordinating conjunctions and prepositions stay lower case
const CHICAGO_ARTICLES_AND_CONJUNCTIONS = ['a', 'an', 'the', 'and', 'but', 'for', 'nor', 'or', 'so', 'yet'];
const CHICAGO_PREPOSITIONS = new Set([
	...['as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'off', 'on', 'onto', 'over', 'per', 'to', 'up', 'via', 'with'],
	...['about', 'above', 'across', 'after', 'against', 'among', 'around', 'before', 'behind', 'below', 'between'],
	...['beyond', 'during', 'inside', 'outside', 'through', 'toward', 'under', 'until', 'upon', 'within', 'without'],
]);
const CHICAGO_MINOR_WORDS = new Set([...CHICAGO_ARTICLES_AND_CONJUNCTIONS, ...CHICAGO_PREPOSITIONS]);

// Prepositions that are also the particle of a phrasal verb ("sign up", "log in"), which Chicago capitalizes
const PHRASAL_PARTICLES = new Set(['up', 'off', 'on', 'in', 'over', 'through', 'around']);

// Stay upper case even when the whole text is upper case. Words that are also ordinary words (US, IT) are left out.
const KNOWN_ACRONYMS = new Set(['FAQ', 'NGO', 'UBI', 'UN', 'EU', 'UK', 'USA', 'SMS', 'API', 'ID', 'CEO', 'HR', 'AI']);

const capitalizeFirst = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const stripPunctuation = (word: string) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

// Words with a capital after their first letter (iPhone, McDonald) are kept as written, unless the whole text is
// upper case
const hasInnerCapital = (word: string) => /\p{Lu}/u.test(word.slice(1));
const isAllUpperCase = (value: string) => !/\p{Ll}/u.test(value);

/** Title case after the Chicago Manual of Style, e.g. "who we support" → "Who We Support". */
export const chicagoTitleCase = (value: string): string => {
	const words = value.trim().split(/\s+/);
	const isMixedCase = !isAllUpperCase(value);

	return words
		.map((word, index) => {
			if (KNOWN_ACRONYMS.has(stripPunctuation(word)) || (isMixedCase && hasInnerCapital(word))) {
				return word;
			}
			const lower = word.toLowerCase();
			const isEdge = index === 0 || index === words.length - 1 || /[:—–]$/.test(words[index - 1] ?? '');
			// "Sign Up for Updates": a particle is followed by a preposition, a preposition by its object. Where
			// that does not settle it, the capital the author wrote does.
			const isParticle =
				PHRASAL_PARTICLES.has(lower) &&
				(CHICAGO_PREPOSITIONS.has(words[index + 1]?.toLowerCase() ?? '') || (isMixedCase && word !== lower));

			if (!isEdge && !isParticle && CHICAGO_MINOR_WORDS.has(lower)) {
				return lower;
			}

			return lower
				.split('-')
				.map((part, partIndex) => (partIndex > 0 && CHICAGO_MINOR_WORDS.has(part) ? part : capitalizeFirst(part)))
				.join('-');
		})
		.join(' ');
};

export const formatNumberLocale = (
	value: number,
	locale: string,
	options: {
		minimumFractionDigits?: number;
		maximumFractionDigits?: number;
		compactThreshold?: number;
		compactLocale?: string;
		compactMaximumFractionDigits?: number;
	} = {},
): string => {
	const {
		minimumFractionDigits = 0,
		maximumFractionDigits = 0,
		compactThreshold = Number.POSITIVE_INFINITY,
		compactLocale = 'en',
		compactMaximumFractionDigits = 1,
	} = options;

	if (Math.abs(value) >= compactThreshold) {
		return normalizeIntlOutput(
			new Intl.NumberFormat(compactLocale, {
				notation: 'compact',
				compactDisplay: 'short',
				maximumFractionDigits: compactMaximumFractionDigits,
			}).format(value),
		);
	}

	return normalizeIntlOutput(new Intl.NumberFormat(locale, { minimumFractionDigits, maximumFractionDigits }).format(value));
};

const COMPACT_THOUSAND_SUFFIX: Record<string, string> = {
	en: 'k',
	de: ' Tsd.',
	fr: ' k',
	it: 'k',
};

const getLocaleLanguage = (locale: string): string => locale.split('-')[0]?.toLowerCase() ?? 'en';

const formatThousandsCompact = (value: number, locale: string): string => {
	const abs = Math.abs(value);
	const sign = value < 0 ? '-' : '';
	const maximumFractionDigits = abs < 10_000 ? 1 : 0;
	const intlCompact = normalizeIntlOutput(
		new Intl.NumberFormat(locale, {
			notation: 'compact',
			compactDisplay: 'short',
			maximumFractionDigits,
		}).format(abs),
	);
	const fullFormatted = normalizeIntlOutput(new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(abs));

	if (intlCompact !== fullFormatted) {
		return `${sign}${intlCompact}`;
	}

	const scaled = abs / 1_000;
	const scaledFormatted = normalizeIntlOutput(
		new Intl.NumberFormat(locale, { maximumFractionDigits, minimumFractionDigits: 0 }).format(scaled),
	);
	const suffix = COMPACT_THOUSAND_SUFFIX[getLocaleLanguage(locale)] ?? COMPACT_THOUSAND_SUFFIX.en;

	return `${sign}${scaledFormatted}${suffix}`;
};

export const formatCompactNumberLocale = (value: number, locale: string): string => {
	if (!Number.isFinite(value)) {
		return '0';
	}

	const abs = Math.abs(value);

	if (abs < 1_000) {
		return formatNumberLocale(value, locale);
	}

	if (abs >= 1_000_000) {
		return normalizeIntlOutput(
			new Intl.NumberFormat(locale, {
				notation: 'compact',
				compactDisplay: 'short',
				maximumFractionDigits: 2,
			}).format(value),
		);
	}

	return formatThousandsCompact(value, locale);
};

export const wholeCurrencyFormatOptions = {
	minimumFractionDigits: 0,
	maximumFractionDigits: 0,
} as const;

export const fractionalCurrencyFormatOptions = {
	minimumFractionDigits: 0,
	maximumFractionDigits: 2,
} as const;

export const formatDateLocale = (
	date: Date | string | null | undefined,
	locale: string,
	options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' },
): string => {
	if (!date) {
		return '—';
	}
	const d = typeof date === 'string' ? new Date(date) : date;
	try {
		return normalizeIntlOutput(new Intl.DateTimeFormat(locale, options).format(d));
	} catch {
		return '—';
	}
};

export const formatDate = (date: Date | string | null | undefined, pattern = 'dd.MM.yyyy'): string => {
	if (!date) {
		return '—';
	}
	const d = typeof date === 'string' ? new Date(date) : date;
	try {
		return format(d, pattern);
	} catch {
		return '—';
	}
};

export const formatUtcDate = (date: Date | string | null | undefined, pattern = 'dd.MM.yyyy'): string => {
	if (!date) {
		return '—';
	}
	const d = typeof date === 'string' ? new Date(date) : date;
	if (Number.isNaN(d.getTime())) {
		return '—';
	}

	if (pattern !== 'dd.MM.yyyy') {
		return formatDate(d, pattern);
	}

	const day = String(d.getUTCDate()).padStart(2, '0');
	const month = String(d.getUTCMonth() + 1).padStart(2, '0');
	const year = d.getUTCFullYear();

	return `${day}.${month}.${year}`;
};

export const isSafeHref = (value: string) => {
	if (value.startsWith('/') && !value.startsWith('//')) {
		return true;
	}
	try {
		const protocol = new URL(value).protocol.toLowerCase();

		return protocol === 'http:' || protocol === 'https:' || protocol === 'mailto:' || protocol === 'tel:';
	} catch {
		return false;
	}
};
