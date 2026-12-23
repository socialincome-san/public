import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import path from 'path';
import { getNewsletterContentHeaders, getSecurityHeaders } from './csp';
import { getRedirects } from './redirects';
import { getRobotsHeaders } from './src/lib/utils/robots';

const nextConfig: NextConfig = {
	transpilePackages: ['@socialincome/design-system', 'storyblok-rich-text-react-renderer'],
	reactStrictMode: true,
	cacheComponents: true,
	// Streamed metadata lands in <body>, where Google ignores canonical and hreflang, and Googlebot is not in
	// Next.js' default list of bots that get it blocking in <head>. Setting this replaces that list, so the rest
	// repeats it (next/dist/shared/lib/router/utils/html-bots). Matched user agents also lose the prerendered shell.
	htmlLimitedBots:
		/Googlebot|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i,
	env: {
		NEXT_PUBLIC_APP_BUILD_TIMESTAMP: new Date().toISOString(),
	},
	redirects: getRedirects,
	// Lottie players load their JSON with fetch(), and Storyblok's CDN sometimes caches files without CORS headers.
	// Served from our own domain, they need none.
	rewrites: () =>
		Promise.resolve([
			{
				source: '/storyblok-assets/:path*',
				destination: 'https://a.storyblok.com/f/109655/:path*',
			},
		]),
	headers: () =>
		Promise.resolve([
			{
				source: '/:path*',
				headers: [...getSecurityHeaders(), ...getRobotsHeaders()],
			},
			// After the rule for all paths: the last rule that sets a header wins.
			{
				source: '/:lang/:currency/newsletter/archive/:newsletterId/content',
				headers: [...getNewsletterContentHeaders()],
			},
		]),
	turbopack: {
		root: path.join(process.cwd(), '..'),
	},
	images: {
		remotePatterns: [
			{
				protocol: 'https',
				hostname: 'a.storyblok.com',
				pathname: '/**',
			},
			{
				protocol: 'https',
				hostname: 'avatars.githubusercontent.com',
				pathname: '/**',
			},
		],
		loader: 'custom',
		loaderFile: './src/lib/utils/storyblock-image-loader.ts',
	},
	serverExternalPackages: ['pdfkit', 'ssh2', 'ssh2-sftp-client'],
	outputFileTracingIncludes: {
		'/\\[lang\\]/\\[currency\\]/newsletter/archive': ['./emails/newsletter/*.html'],
	},
	// Vercel's function request body limit.
	experimental: {
		// The website, portal, partner space and API docs have separate root layouts.
		globalNotFound: true,
		serverActions: {
			bodySizeLimit: '4.5mb',
		},
	},
};

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

export default withNextIntl(nextConfig);
