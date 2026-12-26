import { DefaultLayoutProps, DefaultParams } from '@/app/[lang]/[currency]';
import { ContentPage, getContentPageMetadata } from '@/app/[lang]/[currency]/content-page';
import { getPublishedNestedSlugParams } from '@/app/[lang]/[currency]/published-slug-params';
import { StoryblokPreviewPage } from '@/components/storyblok/storyblok-preview-page';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import {
	getPageStoryPath,
	getWebsitePathTailFromStoryblokSlug,
	isContentPageStoryblokSlug,
	isFolderOverviewStoryblokSlug,
} from '@/lib/storyblok/storyblok-paths';
import { notFound, redirect } from 'next/navigation';

type Props = DefaultLayoutProps<DefaultParams & { slug: string; path: string[] }> & {
	searchParams: Promise<Record<string, string>>;
};

const PREVIEW_SEGMENT = 'preview';

export const generateStaticParams = () => getPublishedNestedSlugParams();

// A folder's overview story (pages/a/a) is also reachable at /a/a, but its page is the folder's /a
const getCanonicalPathTail = (storyPath: string, pathTail: string) =>
	isFolderOverviewStoryblokSlug(storyPath) ? getWebsitePathTailFromStoryblokSlug(storyPath) : pathTail;

export const generateMetadata = async ({ params }: Props) => {
	const { lang, slug, path } = await params;
	const pathTail = [slug, ...path].join('/');

	const storyPath = getPageStoryPath(pathTail);

	return getContentPageMetadata(storyPath, toWebsiteLanguage(lang), getCanonicalPathTail(storyPath, pathTail));
};

// The preview API redirects to "<page path>/preview", which this catch-all receives as its last segment
export default async function NestedContentPageRoute({ params, searchParams }: Props) {
	const { lang, currency, slug, path } = await params;
	const isPreview = path.at(-1) === PREVIEW_SEGMENT;
	const pathTail = [slug, ...(isPreview ? path.slice(0, -1) : path)].join('/');
	const storyPath = getPageStoryPath(pathTail);

	// Stories in folders like pages/persons render on their own routes, never as content pages
	if (!isContentPageStoryblokSlug(storyPath)) {
		return notFound();
	}

	const canonicalPathTail = getCanonicalPathTail(storyPath, pathTail);
	if (!isPreview && canonicalPathTail !== pathTail) {
		return redirect(`${getWebsiteBasePath(lang, toWebsiteCurrency(currency))}/${canonicalPathTail}`);
	}

	if (isPreview) {
		return (
			<StoryblokPreviewPage
				storyPath={storyPath}
				lang={toWebsiteLanguage(lang)}
				currency={toWebsiteCurrency(currency)}
				previewRoutePath={`${getWebsiteBasePath(lang, toWebsiteCurrency(currency))}/${pathTail}/${PREVIEW_SEGMENT}`}
				searchParams={await searchParams}
			/>
		);
	}

	return <ContentPage storyPath={storyPath} lang={lang} currency={currency} searchParams={searchParams} />;
}
