import { DefaultLayoutPropsWithSlug } from '@/app/[lang]/[currency]';
import { getPageMetadata, getPageStructuredData } from '@/app/[lang]/[currency]/page-metadata';
import { getPublishedSlugParams } from '@/app/[lang]/[currency]/published-slug-params';
import { loadProgramDetailData } from '@/components/storyblok/program/load-program-detail-data';
import { ProgramDetail } from '@/components/storyblok/program/program-detail';
import { JsonLd } from '@/components/structured-data/json-ld';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getStoryblokMetadataImage } from '@/lib/storyblok/storyblok-utils';
import { getCommunityPanelData } from '@/modules/community/community.cache';
import { notFound } from 'next/navigation';
import { cache } from 'react';

const getProgramDetailData = cache(loadProgramDetailData);

export const generateStaticParams = () => getPublishedSlugParams('programs');

export const generateMetadata = async ({ params }: DefaultLayoutPropsWithSlug) => {
	const { lang, slug } = await params;
	const programDetailData = await getProgramDetailData(slug, lang);

	return getPageMetadata(
		toWebsiteLanguage(lang),
		`programs/${slug}`,
		programDetailData
			? {
					title: programDetailData.title,
					description: programDetailData.description,
					image: getStoryblokMetadataImage(programDetailData.heroImage, programDetailData.title),
				}
			: {},
	);
};

export default async function ProgramPage({ params }: DefaultLayoutPropsWithSlug) {
	const { slug, lang, currency } = await params;
	const programDetailData = await getProgramDetailData(slug, lang);
	if (!programDetailData) {
		return notFound();
	}

	const [communityResult, structuredData] = await Promise.all([
		getCommunityPanelData(programDetailData.communityPage ?? {}, lang, toWebsiteCurrency(currency)),
		getPageStructuredData(toWebsiteLanguage(lang), `programs/${slug}`, programDetailData),
	]);

	return (
		<>
			<JsonLd data={structuredData} />
			<ProgramDetail
				programDetailData={programDetailData}
				lang={toWebsiteLanguage(lang)}
				currency={toWebsiteCurrency(currency)}
				community={communityResult.success ? communityResult.data : null}
			/>
		</>
	);
}
