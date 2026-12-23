import type { DefaultLayoutProps } from '@/app/[lang]/[currency]';
import { StoryblokPreviewPage } from '@/components/storyblok/storyblok-preview-page';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath } from '@/lib/storyblok/storyblok-paths';

type Props = DefaultLayoutProps & {
	searchParams: Promise<Record<string, string | undefined>>;
};

// Without a route of its own, the preview would reach payback/[audience]
export default async function PaybackPreviewPage({ params, searchParams }: Props) {
	const { lang, currency } = await params;

	return (
		<StoryblokPreviewPage
			storyPath={getPageStoryPath('payback')}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			previewRoutePath={`${getWebsiteBasePath(lang, toWebsiteCurrency(currency))}/payback/preview`}
			searchParams={await searchParams}
		/>
	);
}
