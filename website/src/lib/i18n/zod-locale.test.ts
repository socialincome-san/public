import { z } from 'zod';
import { configureZodLocale } from './zod-locale';

describe('configureZodLocale', () => {
	afterEach(() => {
		configureZodLocale('en');
	});

	test.each([
		['de', 'E-Mail'],
		['fr', 'invalide'],
		['it', 'non valido'],
		['en', 'Invalid email'],
		['kri', 'Invalid email'],
	])('configures zod validation messages for locale %s', (lang, expectedSubstring) => {
		configureZodLocale(lang);

		const result = z.string().email().safeParse('not-an-email');

		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error.issues[0]?.message).toContain(expectedSubstring);
		}
	});
});
