import { cacheLife } from 'next/cache';
import type { Result } from './result';

// Every regeneration of a page is a billed ISR write, and crawlers request every language and currency variant.
// Storyblok content does not wait for this: its webhook expires it on publish.
export const PAGE_REVALIDATE_SECONDS = 3 * 60 * 60;

// Call inside a 'use cache' scope. Failures expire within minutes so an outage does not stick for a full
// revalidation period; a 404 is an answer and caches like a success.
export const cacheResult = async <T>(pending: Promise<Result<T>>): Promise<Result<T>> => {
	const result = await pending;
	if (result.success || result.status === 404) {
		cacheLife({ revalidate: PAGE_REVALIDATE_SECONDS });
	} else {
		cacheLife('minutes');
	}

	return result;
};
