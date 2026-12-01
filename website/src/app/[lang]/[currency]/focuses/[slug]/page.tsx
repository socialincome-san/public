import { DefaultLayoutPropsWithSlug } from '@/app/[lang]/[currency]';
import { getPageMetadata, getPageStructuredData } from '@/app/[lang]/[currency]/page-metadata';
import { getPublishedSlugParams } from '@/app/[lang]/[currency]/published-slug-params';
import type { SearchParamsPageProps } from '@/app/page-props';
import { pickCommunityPage } from '@/components/community/pick-community-page';
import { FocusDetail } from '@/components/storyblok/focus/focus-detail';
import { JsonLd } from '@/components/structured-data/json-ld';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { toWebsiteCurrency } from '@/lib/i18n/utils';
import { getTitleAndTextMetadata } from '@/lib/storyblok/storyblok-utils';
import { getCommunityPanelData } from '@/modules/community/community.cache';
import { getFocusBySlug } from '@/modules/storyblok-content/storyblok-content.cache';
import { notFound } from 'next/navigation';

type FocusPageProps = DefaultLayoutPropsWithSlug & SearchParamsPageProps;

export const generateStaticParams = () => getPublishedSlugParams('focuses');

export const generateMetadata = async ({ params }: DefaultLayoutPropsWithSlug) => {
	const { lang, slug } = await params;

	const focusResult = await getFocusBySlug(slug, lang);

	return getPageMetadata(
		lang as WebsiteLanguage,
		`focuses/${slug}`,
		focusResult.success ? getTitleAndTextMetadata(focusResult.data) : {},
	);
};

export default async function FocusPage({ params, searchParams }: FocusPageProps) {
	const { slug, lang, currency } = await params;
	const focusResult = await getFocusBySlug(slug, lang);

	if (!focusResult.success) {
		return notFound();
	}

	const [communityResult, structuredData] = await Promise.all([
		getCommunityPanelData(pickCommunityPage(focusResult.data.content), lang, toWebsiteCurrency(currency)),
		getPageStructuredData(lang as WebsiteLanguage, `focuses/${slug}`, getTitleAndTextMetadata(focusResult.data)),
	]);

	return (
		<>
			<JsonLd data={structuredData} />
			<FocusDetail
				focus={focusResult.data}
				lang={lang as WebsiteLanguage}
				currency={toWebsiteCurrency(currency)}
				searchParams={searchParams}
				community={communityResult.success ? communityResult.data : null}
			/>
		</>
	);
}
