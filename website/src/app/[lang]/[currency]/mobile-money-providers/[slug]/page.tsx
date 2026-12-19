import type { DefaultLayoutPropsWithSlug } from '@/app/[lang]/[currency]';
import { getPageMetadata, getPageStructuredData } from '@/app/[lang]/[currency]/page-metadata';
import { getPublishedSlugParams } from '@/app/[lang]/[currency]/published-slug-params';
import type { AnySearchParams } from '@/app/page-props';
import { MobileMoneyProviderDetail } from '@/components/storyblok/mobile-money-provider/mobile-money-provider-detail';
import type { MobileMoneyProviderStory } from '@/components/storyblok/mobile-money-provider/mobile-money-provider.utils';
import { JsonLd } from '@/components/structured-data/json-ld';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { WEBSITE_MOBILE_MONEY_PROVIDERS_PATH } from '@/lib/storyblok/storyblok-paths';
import { getMobileMoneyProvider } from '@/modules/storyblok-content/storyblok-content.cache';
import { notFound } from 'next/navigation';

type Props = DefaultLayoutPropsWithSlug & {
	searchParams: Promise<AnySearchParams>;
};

export const generateStaticParams = () => getPublishedSlugParams(WEBSITE_MOBILE_MONEY_PROVIDERS_PATH);

const getProviderMetadata = ({ content }: MobileMoneyProviderStory) => ({
	title: content.title,
	description: content.description,
});

export const generateMetadata = async ({ params }: DefaultLayoutPropsWithSlug) => {
	const { lang, slug } = await params;
	const providerResult = await getMobileMoneyProvider(slug, lang);

	return getPageMetadata(
		toWebsiteLanguage(lang),
		`${WEBSITE_MOBILE_MONEY_PROVIDERS_PATH}/${slug}`,
		providerResult.success ? getProviderMetadata(providerResult.data) : {},
	);
};

export default async function MobileMoneyProviderPage({ params, searchParams }: Props) {
	const { slug, lang, currency } = await params;
	const providerResult = await getMobileMoneyProvider(slug, lang);

	if (!providerResult.success) {
		return notFound();
	}

	const structuredData = await getPageStructuredData(
		toWebsiteLanguage(lang),
		`${WEBSITE_MOBILE_MONEY_PROVIDERS_PATH}/${slug}`,
		getProviderMetadata(providerResult.data),
	);

	return (
		<>
			<JsonLd data={structuredData} />
			<MobileMoneyProviderDetail
				provider={providerResult.data}
				lang={toWebsiteLanguage(lang)}
				currency={toWebsiteCurrency(currency)}
				searchParams={searchParams}
			/>
		</>
	);
}
