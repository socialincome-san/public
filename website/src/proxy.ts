import { VISITOR_GEO_COUNTRY_COOKIE } from '@/lib/geo/visitor-geo';
import {
	findBestLocale,
	isWebsiteLanguage,
	parseCurrencySegment,
	toCurrencySegment,
	type WebsiteCurrency,
} from '@/lib/i18n/utils';
import { WEBSITE_NOT_FOUND_SLUG } from '@/lib/storyblok/storyblok-paths';
import { toCountryCode } from '@/lib/types/country';
import { isMissingWebsitePage } from '@/server/missing-website-page';
import { NextRequest, NextResponse, type NextFetchEvent } from 'next/server';

export const config = {
	matcher: [
		// Skip internal paths (_next)
		'/((?!api|_next/static|_next/image|assets|storyblok-assets|fonts|favicon.ico|sw.js|portal|partner-space|v1/api-docs|openapi.json|sitemap.xml|robots.txt|llms.txt).*)',
	],
};

// URLs before the currency replaced the region segment.
const legacyRegionCurrencies = new Map<string, WebsiteCurrency>([
	['ch', 'CHF'],
	['int', 'USD'],
]);

const redirectToPath = (request: NextRequest, pathname: string, status: 307 | 308) => {
	const url = request.nextUrl.clone();
	url.pathname = pathname;

	return NextResponse.redirect(url, status);
};

const withVisitorCountryCookie = (request: NextRequest, response: NextResponse) => {
	const country = toCountryCode(request.headers.get('x-vercel-ip-country'));
	if (country) {
		response.cookies.set(VISITOR_GEO_COUNTRY_COOKIE, country, {
			httpOnly: true,
			maxAge: 60 * 60 * 24 * 30,
			path: '/',
			sameSite: 'lax',
			secure: process.env.NODE_ENV === 'production',
		});
	}

	return response;
};

const getPathTail = (pathname: string) => {
	try {
		// An encoded slash stays inside its segment, so it cannot match a nested published path
		return pathname
			.split('/')
			.slice(3)
			.filter(Boolean)
			.map((segment) => decodeURIComponent(segment).replaceAll('/', '%2F'))
			.join('/');
	} catch {
		return undefined;
	}
};

/**
 * The URL is the only source of language and currency. A complete prefix passes through; old region and
 * upper-case currency segments redirect permanently; any other path gets the visitor's best locale in front.
 * A complete URL without a published page is rewritten to the prerendered not-found page, because the page
 * itself can only stream a 200.
 */
export const proxy = async (request: NextRequest, event: Pick<NextFetchEvent, 'waitUntil'>) => {
	const { pathname } = request.nextUrl;
	const [, language = '', segment = ''] = pathname.split('/');
	const finish = (response: NextResponse) => withVisitorCountryCookie(request, response);

	if (!isWebsiteLanguage(language)) {
		const best = findBestLocale(request);

		return finish(
			redirectToPath(request, `/${best.language}/${toCurrencySegment(best.currency)}${pathname}`.replace(/\/$/, ''), 307),
		);
	}

	if (parseCurrencySegment(segment)) {
		const pathTail = getPathTail(pathname);
		if (pathTail !== undefined && (await isMissingWebsitePage(pathTail, (promise) => event.waitUntil(promise)))) {
			// A status set here is overridden by the 200 stored with the prerendered shell of the requested route
			const url = request.nextUrl.clone();
			url.pathname = `/${language}/${segment}/${WEBSITE_NOT_FOUND_SLUG}`;

			return finish(NextResponse.rewrite(url));
		}

		return finish(NextResponse.next());
	}

	const afterLanguage = pathname.slice(language.length + 1);
	const knownCurrency = legacyRegionCurrencies.get(segment.toLowerCase()) ?? parseCurrencySegment(segment.toLowerCase());
	if (knownCurrency) {
		return finish(
			redirectToPath(
				request,
				`/${language}/${toCurrencySegment(knownCurrency)}${afterLanguage.slice(segment.length + 1)}`,
				308,
			),
		);
	}

	return finish(
		redirectToPath(request, `/${language}/${toCurrencySegment(findBestLocale(request).currency)}${afterLanguage}`, 307),
	);
};
