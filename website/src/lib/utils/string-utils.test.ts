import {
	chicagoTitleCase,
	formatCompactNumberLocale,
	formatCurrency,
	formatCurrencyLocale,
	formatDate,
	formatNumberLocale,
	formatUtcDate,
	humanize,
	humanizeIdentifier,
	parseCommaSeparatedList,
	slugify,
	titleCase,
} from './string-utils';

const normalizeTestIntlOutput = (value: string): string => value.replace(/['\u2018\u2019\u02BC]/g, ',');

describe('string-utils', () => {
	describe('chicagoTitleCase', () => {
		const cases = [
			{ input: 'who we support', expected: 'Who We Support' },
			{ input: 'GET INVOLVED', expected: 'Get Involved' },
			{ input: 'the power of a basic income', expected: 'The Power of a Basic Income' },
			{ input: 'what we are working on', expected: 'What We Are Working On' },
			{ input: 'reports and downloads', expected: 'Reports and Downloads' },
			{ input: 'country-eligibility review', expected: 'Country-Eligibility Review' },
			{ input: 'open research: a look into the data', expected: 'Open Research: A Look into the Data' },
			{ input: 'FAQ for iPhone users', expected: 'FAQ for iPhone Users' },
			{ input: '  extra   spaces ', expected: 'Extra Spaces' },
			{ input: 'FAQ', expected: 'FAQ' },
			{ input: 'FAQ AND DOWNLOADS', expected: 'FAQ and Downloads' },
			{ input: 'sign up for updates', expected: 'Sign Up for Updates' },
			{ input: 'Sign Up for Updates', expected: 'Sign Up for Updates' },
			{ input: 'Sign Up Today', expected: 'Sign Up Today' },
			{ input: 'log in to your account', expected: 'Log In to Your Account' },
			{ input: 'a walk up the hill', expected: 'A Walk up the Hill' },
		];

		cases.forEach(({ input, expected }) => {
			test(`"${input}"`, () => {
				expect(chicagoTitleCase(input)).toBe(expected);
			});
		});
	});

	describe('parseCommaSeparatedList', () => {
		test('trims entries and drops empty and repeated ones', () => {
			expect(parseCommaSeparatedList(' a@example.org, ,b@example.org,a@example.org ')).toEqual([
				'a@example.org',
				'b@example.org',
			]);
		});

		test('returns an empty list for a missing setting', () => {
			expect(parseCommaSeparatedList(undefined)).toEqual([]);
		});
	});

	describe('slugify', () => {
		const cases = [
			{ input: 'Hello World!', expected: 'hello-world' },
			{ input: '  Leading and trailing spaces  ', expected: 'leading-and-trailing-spaces' },
			{ input: 'Special #$&* Characters', expected: 'special-characters' },
			{ input: 'Multiple    Spaces', expected: 'multiple-spaces' },
			{ input: 'Accented éüçô Characters', expected: 'accented-characters' },
			{ input: 'Mixed CASE Input', expected: 'mixed-case-input' },
			{ input: '123 Numbers 456', expected: '123-numbers-456' },
			{ input: '---Dashes---and___underscores___', expected: 'dashes-and-underscores' },
			{ input: 'Emoji 😊 Test 🚀', expected: 'emoji-test' },
		];

		cases.forEach(({ input, expected }) => {
			test(`slugify("${input}") → "${expected}"`, () => {
				expect(slugify(input)).toBe(expected);
			});
		});
	});

	describe('humanize', () => {
		test('replaces underscores with spaces', () => {
			expect(humanize('american_express')).toBe('american express');
			expect(humanize('visa')).toBe('visa');
		});
	});

	describe('titleCase', () => {
		test('card brands and types', () => {
			expect(titleCase('visa')).toBe('Visa');
			expect(titleCase('american_express')).toBe('American Express');
			expect(titleCase('sepa_debit')).toBe('Sepa Debit');
		});
	});

	describe('humanizeIdentifier', () => {
		test('converts camelCase, snake_case and kebab-case to title words', () => {
			expect(humanizeIdentifier('programName')).toBe('Program Name');
			expect(humanizeIdentifier('local_partner_name')).toBe('Local Partner Name');
			expect(humanizeIdentifier('created-at')).toBe('Created At');
		});
	});

	describe('formatCurrency', () => {
		test('formats CHF the Swiss way', () => {
			expect(formatCurrency(3788)).toBe("CHF\u00a03'788");
		});
	});

	describe('formatCurrencyLocale', () => {
		test('writes CHF the Swiss way of each language', () => {
			expect(formatCurrencyLocale(3788, 'CHF', 'de')).toBe("CHF\u00a03'788");
			expect(formatCurrencyLocale(3788, 'CHF', 'fr')).toBe("3'788\u00a0CHF");
			expect(formatCurrencyLocale(37880, 'CHF', 'it')).toBe("CHF\u00a037'880");
			expect(formatCurrencyLocale(3788, 'CHF', 'en')).toBe("CHF\u00a03'788");
			expect(formatCurrencyLocale(3788, 'CHF', 'de-CH')).toBe("CHF\u00a03'788");
		});

		test('writes other currencies with their code, placed the way of the language', () => {
			expect(formatCurrencyLocale(3788, 'USD', 'de')).toBe('3.788\u00a0USD');
			expect(formatCurrencyLocale(3788, 'USD', 'en')).toBe('USD\u00a03,788');
			expect(formatCurrencyLocale(3788, 'EUR', 'en')).toBe('EUR\u00a03,788');
			expect(formatCurrencyLocale(3788, 'EUR', 'de')).toBe('3.788\u00a0EUR');
		});

		test('uses a visible no-break space instead of the narrow one', () => {
			expect(formatCurrencyLocale(3788, 'EUR', 'fr')).toBe('3\u00a0788\u00a0EUR');
		});

		test('keeps the given fraction digits', () => {
			expect(formatCurrencyLocale(9876.54, 'CHF', 'de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe(
				"CHF\u00a09'876.54",
			);
		});

		test('falls back for invalid currency', () => {
			const result = formatCurrencyLocale(1000, 'XXX', 'de-CH');
			expect(result).toContain('XXX');
		});

		test('uses compact currency format when threshold is reached', () => {
			expect(formatCurrencyLocale(294_104_200, 'CHF', 'de-CH', { compactThreshold: 1_000_000 })).toBe('CHF\u00a0294.1M');
		});

		test('writes the currency code in compact format too', () => {
			expect(formatCurrencyLocale(12_300_000, 'USD', 'en', { compactThreshold: 1_000_000 })).toBe('USD\u00a012.3M');
			expect(formatCurrencyLocale(12_300_000, 'EUR', 'en', { compactThreshold: 1_000_000 })).toBe('EUR\u00a012.3M');
		});

		test('keeps regular currency format when below compact threshold', () => {
			expect(formatCurrencyLocale(999_999, 'CHF', 'de-CH', { compactThreshold: 1_000_000 })).toBe("CHF\u00a0999'999");
		});
	});

	describe('formatNumberLocale', () => {
		test('formats integer numbers', () => {
			const value = 1234567;
			const expected = normalizeTestIntlOutput(
				new Intl.NumberFormat('de-CH', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value),
			);
			expect(formatNumberLocale(value, 'de-CH')).toBe(expected);
		});

		test('formats with fraction digits', () => {
			const value = 1234.5678;
			const expected = normalizeTestIntlOutput(
				new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value),
			);
			expect(formatNumberLocale(value, 'de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe(expected);
		});

		test('uses compact number format when threshold is reached', () => {
			const value = 294_104_200;
			const expected = normalizeTestIntlOutput(
				new Intl.NumberFormat('en', {
					notation: 'compact',
					compactDisplay: 'short',
					maximumFractionDigits: 1,
				}).format(value),
			);

			expect(formatNumberLocale(value, 'de-CH', { compactThreshold: 1_000_000 })).toBe(expected);
		});

		test('keeps regular number format when below compact threshold', () => {
			const value = 999_999;
			const expected = normalizeTestIntlOutput(
				new Intl.NumberFormat('de-CH', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value),
			);

			expect(formatNumberLocale(value, 'de-CH', { compactThreshold: 1_000_000 })).toBe(expected);
		});

		test('normalizes swiss thousands separator apostrophe', () => {
			expect(formatNumberLocale(4650, 'de-CH')).toBe('4,650');
		});
	});

	describe('formatCompactNumberLocale', () => {
		test('keeps values below 1,000 unabbreviated', () => {
			expect(formatCompactNumberLocale(999, 'en')).toBe('999');
			expect(formatCompactNumberLocale(500, 'de')).toBe('500');
		});

		test('abbreviates thousands in English', () => {
			expect(formatCompactNumberLocale(1_234, 'en')).toBe('1.2K');
			expect(formatCompactNumberLocale(123_456, 'en')).toBe('123K');
		});

		test('abbreviates thousands in French', () => {
			expect(formatCompactNumberLocale(123_456, 'fr')).toBe('123\u00a0k');
		});

		test('abbreviates thousands in German with Tsd. suffix', () => {
			expect(formatCompactNumberLocale(123_456, 'de')).toBe('123 Tsd.');
		});

		test('uses short-form millions with locale-specific labels', () => {
			expect(formatCompactNumberLocale(1_234_567, 'en')).toBe('1.23M');
			expect(formatCompactNumberLocale(1_234_567, 'de')).toBe('1,23\u00a0Mio.');
			expect(formatCompactNumberLocale(1_234_567, 'fr')).toBe('1,23\u00a0M');
			expect(formatCompactNumberLocale(1_234_567, 'it')).toBe('1,23\u00a0Mln');
		});

		test('returns 0 for non-finite values', () => {
			expect(formatCompactNumberLocale(Number.NaN, 'en')).toBe('0');
		});
	});

	describe('formatDate', () => {
		test('formats Date object', () => {
			const d = new Date('2026-02-17T00:00:00Z');
			expect(formatDate(d, 'dd.MM.yyyy')).toBe('17.02.2026');
		});

		test('formats ISO string', () => {
			expect(formatDate('2026-02-17', 'dd.MM.yyyy')).toBe('17.02.2026');
		});

		test('returns em dash for invalid', () => {
			expect(formatDate(null)).toBe('—');
			// Invalid date string should not throw
			expect(formatDate('invalid-date')).toBe('—');
		});
	});

	describe('formatUtcDate', () => {
		test('formats UTC calendar date regardless of local timezone', () => {
			expect(formatUtcDate(new Date('2026-03-05T00:00:00.000Z'))).toBe('05.03.2026');
		});

		test('returns em dash for invalid input', () => {
			expect(formatUtcDate(null)).toBe('—');
			expect(formatUtcDate('invalid-date')).toBe('—');
		});
	});
});
