import { DefaultPageProps } from '@/app/[lang]/[currency]';
import { StoryblokPreviewPage } from '@/components/storyblok/storyblok-preview-page';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import {
	getMobileMoneyProvidersOverviewStoryPath,
	WEBSITE_MOBILE_MONEY_PROVIDERS_PATH,
} from '@/lib/storyblok/storyblok-paths';

type PreviewPageProps = DefaultPageProps & {
	searchParams: Promise<Record<string, string | undefined>>;
};

export default async function MobileMoneyProvidersOverviewPreviewRoute({ params, searchParams }: PreviewPageProps) {
	const { lang, currency } = await params;
	const resolvedSearchParams = await searchParams;

	return (
		<StoryblokPreviewPage
			storyPath={getMobileMoneyProvidersOverviewStoryPath()}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			previewRoutePath={`${getWebsiteBasePath(lang, toWebsiteCurrency(currency))}/${WEBSITE_MOBILE_MONEY_PROVIDERS_PATH}/preview`}
			searchParams={resolvedSearchParams}
		/>
	);
}
