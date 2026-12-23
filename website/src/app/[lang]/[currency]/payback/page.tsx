import type { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { ContentPage, getContentPageMetadata } from '@/app/[lang]/[currency]/content-page';
import { toWebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath } from '@/lib/storyblok/storyblok-paths';

const PATH_TAIL = 'payback';

export const generateMetadata = async ({ params }: DefaultLayoutProps) => ({
	...(await getContentPageMetadata(getPageStoryPath(PATH_TAIL), toWebsiteLanguage((await params).lang), PATH_TAIL)),
	// A tool for sending links, not a page to find through search
	robots: { index: false, follow: false },
});

export default async function PaybackPage({ params, searchParams }: DefaultPageProps) {
	const { lang, currency } = await params;

	return <ContentPage storyPath={getPageStoryPath(PATH_TAIL)} lang={lang} currency={currency} searchParams={searchParams} />;
}
