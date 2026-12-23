import {
	getNewsletterArchiveEntry,
	prepareNewsletterHtml,
} from '@/app/[lang]/[currency]/newsletter/archive/newsletter-archive';
import { isWebsiteLanguage, parseCurrencySegment } from '@/lib/i18n/utils';

type RouteContext = {
	params: Promise<{ lang: string; currency: string; newsletterId: string }>;
};

export const GET = async (_request: Request, { params }: RouteContext) => {
	const { lang, currency, newsletterId } = await params;
	const parsedCurrency = parseCurrencySegment(currency);
	if (!isWebsiteLanguage(lang) || !parsedCurrency) {
		return Response.json({ error: 'Not found' }, { status: 404 });
	}

	const entry = await getNewsletterArchiveEntry(newsletterId);
	if (!entry) {
		return Response.json({ error: 'Not found' }, { status: 404 });
	}

	// The security headers come from next.config.ts, which overrides any set here.
	return new Response(prepareNewsletterHtml(entry.html), {
		headers: {
			'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
			'Content-Type': 'text/html; charset=utf-8',
		},
	});
};
