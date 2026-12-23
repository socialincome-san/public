import { DefaultLayoutPropsWithSlug } from '@/app/[lang]/[currency]';
import { getPageMetadata, getPageStructuredData } from '@/app/[lang]/[currency]/page-metadata';
import { getPublishedSlugParams } from '@/app/[lang]/[currency]/published-slug-params';
import { pickCommunityPage } from '@/components/community/pick-community-page';
import { CountryDetail } from '@/components/storyblok/country/country-detail';
import { JsonLd } from '@/components/structured-data/json-ld';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import { getStoryblokMetadataImage } from '@/lib/storyblok/storyblok-utils';
import { getCommunityPanelData } from '@/modules/community/community.cache';
import { getCountryPageStats } from '@/modules/countries/country.cache';
import { getCountryBySlug } from '@/modules/storyblok-content/storyblok-content.cache';
import { notFound } from 'next/navigation';

export const generateStaticParams = () => getPublishedSlugParams('countries');

export const generateMetadata = async ({ params }: DefaultLayoutPropsWithSlug) => {
	const { lang, slug } = await params;

	const countryResult = await getCountryBySlug(slug, lang);
	const country = countryResult.success ? countryResult.data.content : undefined;

	return getPageMetadata(
		toWebsiteLanguage(lang),
		`countries/${slug}`,
		country
			? {
					title: country.title,
					description: storyblokRichtextToPlainText(country.description),
					image: getStoryblokMetadataImage(country.heroImage),
				}
			: {},
	);
};

export default async function CountryPage({ params }: DefaultLayoutPropsWithSlug) {
	const { slug, lang, currency } = await params;
	const countryResult = await getCountryBySlug(slug, lang);

	if (!countryResult.success) {
		return notFound();
	}

	const country = countryResult.data.content;
	const [statsResult, communityResult, structuredData] = await Promise.all([
		getCountryPageStats(country.isoCode.toString()),
		getCommunityPanelData(pickCommunityPage(country), lang, toWebsiteCurrency(currency)),
		getPageStructuredData(toWebsiteLanguage(lang), `countries/${slug}`, {
			title: country.title,
			description: storyblokRichtextToPlainText(country.description),
		}),
	]);

	return (
		<>
			<JsonLd data={structuredData} />
			<CountryDetail
				country={countryResult.data}
				lang={toWebsiteLanguage(lang)}
				currency={toWebsiteCurrency(currency)}
				pageStats={statsResult.success ? statsResult.data : null}
				community={communityResult.success ? communityResult.data : null}
			/>
		</>
	);
}
