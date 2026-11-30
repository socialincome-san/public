/**
 * Fetches every page in sitemap.xml, collects its internal links (anchors, canonical and hreflang alternates) and
 * reports each target that does not answer 200, with the pages linking to it. Redirects that end on a page are
 * listed as warnings; everything else fails the run.
 *
 * npm run check:links [-- https://preview-url.vercel.app]
 */

const DEFAULT_ORIGIN = 'https://www.socialincome.org';
const CONCURRENCY = 8;

const siteOrigin = new URL(process.argv[2] ?? DEFAULT_ORIGIN).origin;

const decodeEntities = (value: string) =>
	value
		.replaceAll('&quot;', '"')
		.replaceAll('&#x27;', "'")
		.replaceAll('&#39;', "'")
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		// Last, so that an escaped entity such as &amp;lt; is decoded only once
		.replaceAll('&amp;', '&');

const getAttribute = (tag: string, name: string) =>
	new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`, 'i')
		.exec(tag)
		?.slice(1)
		.find((value) => value !== undefined);

// The sitemap names production URLs; checking a preview fetches the same paths from the preview
const toCheckedUrl = (url: string) => {
	const parsed = new URL(url);

	return `${siteOrigin}${parsed.pathname}${parsed.search}`;
};

const getSitemapUrls = async () => {
	const response = await fetch(`${siteOrigin}/sitemap.xml`);
	if (!response.ok) {
		throw new Error(`sitemap.xml answered ${response.status}`);
	}
	const xml = await response.text();
	const urls = [
		...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => toCheckedUrl(decodeEntities(loc.trim())))),
	];
	if (urls.length === 0) {
		throw new Error('sitemap.xml lists no URLs');
	}

	return urls;
};

const toInternalUrl = (href: string, pageUrl: string) => {
	if (/^(mailto|tel|javascript|data):/i.test(href) || href.startsWith('#')) {
		return undefined;
	}
	try {
		const url = new URL(href, pageUrl);
		url.hash = '';

		// Cloudflare serves /cdn-cgi/ itself, e.g. the email links it obfuscates
		const isInternal = (url.origin === siteOrigin || url.origin === DEFAULT_ORIGIN) && !url.pathname.startsWith('/cdn-cgi/');

		return isInternal ? toCheckedUrl(url.href) : undefined;
	} catch {
		return undefined;
	}
};

const getInternalLinks = (html: string, pageUrl: string) => {
	const tags = [
		...html.matchAll(/<a\s[^>]*>/gi),
		...[...html.matchAll(/<link\s[^>]*>/gi)].filter(([tag]) => /\srel=["']?(canonical|alternate)/i.test(tag)),
	];

	return tags.flatMap(([tag]) => {
		const href = getAttribute(tag, 'href');
		const url = href === undefined ? undefined : toInternalUrl(decodeEntities(href.trim()), pageUrl);

		return url ? [url] : [];
	});
};

type Check = {
	// The first answer and, behind a redirect, where the chain ends
	status: number;
	location?: string;
	finalStatus: number;
	finalUrl: string;
	html?: string;
};

const MAX_REDIRECTS = 5;

const fetchCheck = async (url: string, readHtml: boolean): Promise<Check> => {
	try {
		let response = await fetch(url, { redirect: 'manual' });
		const status = response.status;
		const location = response.headers.get('location') ?? undefined;
		let nextUrl = url;
		for (let hop = 0; hop < MAX_REDIRECTS && response.status >= 300 && response.status < 400; hop++) {
			const target = response.headers.get('location');
			if (!target) {
				break;
			}
			await response.body?.cancel();
			nextUrl = new URL(target, nextUrl).href;
			response = await fetch(nextUrl, { redirect: 'manual' });
		}
		const html = readHtml && response.status === 200 ? await response.text() : undefined;
		if (html === undefined) {
			await response.body?.cancel();
		}

		return { status, location, finalStatus: response.status, finalUrl: nextUrl, html };
	} catch (error) {
		console.error(`Could not fetch ${url}`, error);

		return { status: 0, finalStatus: 0, finalUrl: url };
	}
};

const mapWithConcurrency = async <T, R>(items: T[], run: (item: T) => Promise<R>) => {
	const results: R[] = [];
	let next = 0;
	const worker = async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await run(items[index]);
		}
	};
	await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));

	return results;
};

const main = async () => {
	const pageUrls = await getSitemapUrls();
	console.info(`Checking ${pageUrls.length} sitemap pages on ${siteOrigin}`);

	const sourcesByTarget = new Map<string, Set<string>>();
	const checkByUrl = new Map<string, Check>();
	const addSource = (target: string, source: string) => {
		const sources = sourcesByTarget.get(target) ?? new Set<string>();
		sources.add(source);
		sourcesByTarget.set(target, sources);
	};

	await mapWithConcurrency(pageUrls, async (pageUrl) => {
		const check = await fetchCheck(pageUrl, true);
		checkByUrl.set(pageUrl, check);
		addSource(pageUrl, 'sitemap.xml');
		for (const target of check.html ? getInternalLinks(check.html, check.finalUrl) : []) {
			addSource(target, pageUrl);
		}
	});

	const unchecked = [...sourcesByTarget.keys()].filter((url) => !checkByUrl.has(url));
	console.info(`Checking ${unchecked.length} linked URLs`);
	await mapWithConcurrency(unchecked, async (url) => {
		checkByUrl.set(url, await fetchCheck(url, false));
	});

	const problems = [...checkByUrl.entries()]
		.filter(([, { status }]) => status !== 200)
		.sort(([left], [right]) => left.localeCompare(right));
	// A redirect that ends on a page works but costs a hop; one that ends anywhere else is a dead link
	const redirects = problems.filter(([, { finalStatus }]) => finalStatus === 200);
	const errors = problems.filter(([, { finalStatus }]) => finalStatus !== 200);

	const report = (title: string, entries: typeof problems) => {
		if (entries.length === 0) {
			return;
		}
		console.info(`\n${title} (${entries.length})`);
		for (const [url, { status, location, finalStatus }] of entries) {
			const redirect = location ? ` -> ${location}${finalStatus === 200 ? '' : ` (ends in ${finalStatus})`}` : '';
			console.info(`\n${status} ${url}${redirect}`);
			for (const source of [...(sourcesByTarget.get(url) ?? [])].sort()) {
				console.info(`    linked from ${source}`);
			}
		}
	};

	report('Redirects', redirects);
	report('Broken', errors);
	console.info(`\n${checkByUrl.size} URLs checked: ${errors.length} broken, ${redirects.length} redirects`);
	process.exitCode = errors.length > 0 ? 1 : 0;
};

main().catch((error: unknown) => {
	console.error(error);
	process.exitCode = 1;
});
