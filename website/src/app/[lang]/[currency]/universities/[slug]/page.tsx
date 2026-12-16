import type { DefaultLayoutPropsWithSlug } from '@/app/[lang]/[currency]';
import { getPageMetadata, getPageStructuredData } from '@/app/[lang]/[currency]/page-metadata';
import { getPublishedSlugParams } from '@/app/[lang]/[currency]/published-slug-params';
import { UniversityDetail } from '@/components/storyblok/university/university-detail';
import { hasUniversityPage, type UniversityStory } from '@/components/storyblok/university/university.utils';
import { JsonLd } from '@/components/structured-data/json-ld';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { STORYBLOK_FAQ_FOLDER, WEBSITE_UNIVERSITIES_PATH } from '@/lib/storyblok/storyblok-paths';
import { getFaqsBySlugs, getUniversity } from '@/modules/storyblok-content/storyblok-content.cache';
import { notFound } from 'next/navigation';

// Shown on every university page; their text is edited in Storyblok
const UNIVERSITY_FAQ_SLUGS = [
	`${STORYBLOK_FAQ_FOLDER}/do-i-have-to-study-or-work-at-a-university-to-volunteer`,
	`${STORYBLOK_FAQ_FOLDER}/can-i-volunteer-alongside-my-studies-or-job`,
	`${STORYBLOK_FAQ_FOLDER}/which-languages-do-i-need-to-speak-to-volunteer`,
	`${STORYBLOK_FAQ_FOLDER}/does-social-income-partner-with-universities`,
];

export const generateStaticParams = () => getPublishedSlugParams(WEBSITE_UNIVERSITIES_PATH);

const getUniversityMetadata = ({ content }: UniversityStory) => ({
	title: content.name,
	description: content.description,
});

export const generateMetadata = async ({ params }: DefaultLayoutPropsWithSlug) => {
	const { lang, slug } = await params;
	const universityResult = await getUniversity(slug, lang);

	return getPageMetadata(
		toWebsiteLanguage(lang),
		`${WEBSITE_UNIVERSITIES_PATH}/${slug}`,
		universityResult.success && hasUniversityPage(universityResult.data) ? getUniversityMetadata(universityResult.data) : {},
	);
};

export default async function UniversityPage({ params }: DefaultLayoutPropsWithSlug) {
	const { slug, lang, currency } = await params;
	const [universityResult, faqsResult] = await Promise.all([
		getUniversity(slug, lang),
		getFaqsBySlugs(lang, UNIVERSITY_FAQ_SLUGS),
	]);

	if (!universityResult.success || !hasUniversityPage(universityResult.data)) {
		return notFound();
	}

	const structuredData = await getPageStructuredData(
		toWebsiteLanguage(lang),
		`${WEBSITE_UNIVERSITIES_PATH}/${slug}`,
		getUniversityMetadata(universityResult.data),
	);

	return (
		<>
			<JsonLd data={structuredData} />
			<UniversityDetail
				university={universityResult.data}
				faqs={faqsResult.success ? faqsResult.data : []}
				lang={toWebsiteLanguage(lang)}
				currency={toWebsiteCurrency(currency)}
			/>
		</>
	);
}
