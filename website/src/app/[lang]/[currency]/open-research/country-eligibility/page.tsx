import type { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { ContentPage } from '@/app/[lang]/[currency]/content-page';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { toWebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath } from '@/lib/storyblok/storyblok-paths';
import { getTranslations } from 'next-intl/server';

const PATH_TAIL = 'open-research/country-eligibility';

// The story's meta title and description exist only in English; the i18n files translate them into every language
export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = toWebsiteLanguage((await params).lang);
	const t = await getTranslations({ locale: lang, namespace: 'create-program-wizard' });

	return getPageMetadata(lang, PATH_TAIL, {
		title: t('country_eligibility_page.title'),
		description: t('country_eligibility_page.description'),
	});
};

export default async function CountryEligibilityPage({ params, searchParams }: DefaultPageProps) {
	const { lang, currency } = await params;
	const t = await getTranslations('create-program-wizard');

	return (
		<ContentPage
			storyPath={getPageStoryPath(PATH_TAIL)}
			lang={lang}
			currency={currency}
			searchParams={searchParams}
			folderBreadcrumb={{ label: t('country_eligibility_page.open_research') }}
			currentBreadcrumb={{ label: t('country_eligibility_page.title') }}
		/>
	);
}
