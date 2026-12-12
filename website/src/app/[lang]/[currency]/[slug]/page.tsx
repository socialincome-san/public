import { DefaultLayoutPropsWithSlug, DefaultPageProps } from '@/app/[lang]/[currency]';
import { ContentPage, getContentPageMetadata } from '@/app/[lang]/[currency]/content-page';
import { getPublishedSlugParams } from '@/app/[lang]/[currency]/published-slug-params';
import { toWebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath, WEBSITE_NOT_FOUND_SLUG } from '@/lib/storyblok/storyblok-paths';

export const generateStaticParams = async () => [...(await getPublishedSlugParams()), { slug: WEBSITE_NOT_FOUND_SLUG }];

export const generateMetadata = async ({ params }: DefaultLayoutPropsWithSlug) => {
	const { lang, slug } = await params;
	// Missing pages are rewritten here, so a canonical or hreflang would point every 404 at this slug
	if (slug === WEBSITE_NOT_FOUND_SLUG) {
		return {};
	}

	return getContentPageMetadata(getPageStoryPath(slug), toWebsiteLanguage(lang), slug);
};

export default async function ContentPageRoute({ params, searchParams }: DefaultLayoutPropsWithSlug & DefaultPageProps) {
	const { slug, lang, currency } = await params;

	return <ContentPage storyPath={getPageStoryPath(slug)} lang={lang} currency={currency} searchParams={searchParams} />;
}
