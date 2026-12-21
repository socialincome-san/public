import { DefaultLayoutProps, DefaultParams } from '@/app/[lang]/[currency]';
import { MobileMoneyProviderDetail } from '@/components/storyblok/mobile-money-provider/mobile-money-provider-detail';
import type { MobileMoneyProviderStory } from '@/components/storyblok/mobile-money-provider/mobile-money-provider.utils';
import { StoryblokPreviewStory } from '@/components/storyblok/storyblok-preview-story';
import { getWebsiteBasePath, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getMobileMoneyProviderStoryPath, WEBSITE_MOBILE_MONEY_PROVIDERS_PATH } from '@/lib/storyblok/storyblok-paths';
import { getStoryWithFallbackAction } from '@/modules/storyblok-content/storyblok-content.actions';

type PreviewPageProps = DefaultLayoutProps<DefaultParams & { slug: string }> & {
	searchParams: Promise<Record<string, string | undefined>>;
};

export default async function PreviewMobileMoneyProviderPage({ params, searchParams }: PreviewPageProps) {
	const { slug, lang, currency } = await params;
	const resolvedSearchParams = await searchParams;
	const websiteLanguage = toWebsiteLanguage(lang);
	const websiteCurrency = toWebsiteCurrency(currency);

	return (
		<StoryblokPreviewStory<MobileMoneyProviderStory>
			storyPath={getMobileMoneyProviderStoryPath(slug)}
			component="mobileMoneyProvider"
			lang={websiteLanguage}
			previewRoutePath={`${getWebsiteBasePath(lang, websiteCurrency)}/${WEBSITE_MOBILE_MONEY_PROVIDERS_PATH}/${slug}/preview`}
			searchParams={resolvedSearchParams}
			loadStory={async (path, language) => {
				const storyResult = await getStoryWithFallbackAction<MobileMoneyProviderStory>({ storyPath: path, language });

				// The folder also holds the overview page, which is no provider
				return storyResult.success && storyResult.data.content.component === 'mobileMoneyProvider' ? storyResult.data : null;
			}}
			renderStory={(story) => (
				<MobileMoneyProviderDetail
					provider={story}
					lang={websiteLanguage}
					currency={websiteCurrency}
					searchParams={Promise.resolve(resolvedSearchParams)}
					preservedQuery={resolvedSearchParams}
				/>
			)}
		/>
	);
}
