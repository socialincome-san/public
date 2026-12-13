import { verifyStoryblokWebhook } from '@/modules/storyblok-content/storyblok-content.service';
import { STORYBLOK_CACHE_TAG } from '@/modules/storyblok-content/storyblok-content.types';
import { revalidateTag } from 'next/cache';
import { after, NextRequest, NextResponse } from 'next/server';

// Storyblok can take a few seconds to serve a published change. A page rendered in that window caches the old
// content again, so the cache is expired once more after this delay.
const LATEST_CONTENT_DELAY_MS = 10_000;

/**
 * Storyblok webhook target: revalidate cached Storyblok content after content changes. A story can appear on
 * many pages (teasers, related articles, navigation), so all Storyblok reads share one cache tag.
 * `expire: 0` instead of `'max'`: with stale-while-revalidate, the page re-render reads the still-stale
 * `'use cache'` entries and caches the page with the old content until the next publish.
 * Storyblok signs the raw body; we verify the `webhook-signature` header (HMAC-SHA1 hex) against
 * `STORYBLOK_WEBHOOK_SECRET`, which must match the webhook's "Secret key".
 * @see https://www.storyblok.com/tp/webhook-secret-with-different-technologies
 */
export const POST = async (request: NextRequest) => {
	const rawBody = await request.text();
	const signature = request.headers.get('webhook-signature');

	const verification = verifyStoryblokWebhook(rawBody, signature);
	if (!verification.success) {
		return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
	}

	revalidateTag(STORYBLOK_CACHE_TAG, { expire: 0 });
	after(async () => {
		await new Promise((resolve) => setTimeout(resolve, LATEST_CONTENT_DELAY_MS));
		revalidateTag(STORYBLOK_CACHE_TAG, { expire: 0 });
	});

	return NextResponse.json({ revalidated: true });
};
