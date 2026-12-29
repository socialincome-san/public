export const EMAIL_REGEX = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export const E164_OPTIONAL_PHONE_REGEX = /^$|^\+[1-9]\d{1,14}$/;
export const SLUG_REGEX = /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/;

export const TRAILING_SLASHES_REGEX = /\/+$/;
export const UNDERSCORE_REGEX = /_/g;
export const WHITESPACE_REGEX = /\s+/g;
export const NON_ALPHANUMERIC_DASH_REGEX = /[^a-z0-9]+/g;
export const LEADING_TRAILING_DASHES_REGEX = /^-+|-+$/g;
export const DATA_TABLE_FETCH_PREFIX_REGEX = /^Could not fetch [^:]+:\s*/i;

export const CSV_DOUBLE_QUOTES_REGEX = /"/g;
export const CSV_NEEDS_QUOTES_REGEX = /[",\n]/;
export const CSV_QUOTED_TEXT_REGEX = /"[^"]*"/g;
// Country code plus subscriber number; shorter numbers are local and must stay untouched
export const CSV_PHONE_WITHOUT_PLUS_REGEX = /^[1-9]\d{9,14}$/;

// Matches a time-commitment datasource value that is a plain number of hours ("1-2", "16+"), as
// opposed to a worded entry such as "On a break" — only the former takes an "hrs/week" unit.
export const HOURS_RANGE_REGEX = /^\d+(?:\s*[-–]\s*\d+)?\+?$/;

export const CAMEL_CASE_BOUNDARY_REGEX = /([a-z0-9])([A-Z])/g;
export const UNDERSCORE_DASH_SEQUENCE_REGEX = /[_-]+/g;
export const WHITESPACE_SPLIT_REGEX = /\s+/;
export const TITLE_CASE_UNDERSCORE_REGEX = /^_*(.)|_+(.)/g;
export const START_CHARACTER_REGEX = /^./;

export const WEBSITE_AUTH_CONFIRM_LOGIN_PATH_REGEX = /\/auth\/confirm-login\/?$/;
export const CONFIRM_LOGIN_PATH_REGEX = /\/confirm-login\/?$/;

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const makeLanguagePrefixRegex = (language: string): RegExp => new RegExp(`^${escapeRegex(language)}(/|$)`, 'i');

export const makeSlugPrefixRegex = (slug: string): RegExp => new RegExp(`^${escapeRegex(slug)}/`);
