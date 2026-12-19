import { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { ContentPage, getContentPageMetadata } from '@/app/[lang]/[currency]/content-page';
import { toWebsiteLanguage } from '@/lib/i18n/utils';
import {
	getMobileMoneyProvidersOverviewStoryPath,
	WEBSITE_MOBILE_MONEY_PROVIDERS_PATH,
} from '@/lib/storyblok/storyblok-paths';
import { getTranslations } from 'next-intl/server';

export const generateMetadata = async ({ params }: DefaultLayoutProps) =>
	getContentPageMetadata(
		getMobileMoneyProvidersOverviewStoryPath(),
		toWebsiteLanguage((await params).lang),
		WEBSITE_MOBILE_MONEY_PROVIDERS_PATH,
	);

export default async function MobileMoneyProvidersOverviewRoute({ params, searchParams }: DefaultPageProps) {
	const { lang, currency } = await params;
	const t = await getTranslations('website-common');

	return (
		<ContentPage
			storyPath={getMobileMoneyProvidersOverviewStoryPath()}
			lang={lang}
			currency={currency}
			searchParams={searchParams}
			folderBreadcrumb={{ label: t('mobile-money-providers.title') }}
		/>
	);
}
