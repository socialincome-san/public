import type { DefaultLayoutPropsWithSlug } from '@/app/[lang]/[currency]';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { getPublishedSlugParams } from '@/app/[lang]/[currency]/published-slug-params';
import { VolunteerOpportunityDetail } from '@/components/storyblok/volunteering/volunteer-opportunity-detail';
import {
	getVolunteerOpportunitySummary,
	type VolunteerOpportunityStory,
} from '@/components/storyblok/volunteering/volunteer-opportunity.utils';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getVolunteerOpportunityStoryPath, WEBSITE_VOLUNTEER_OPENINGS_PATH } from '@/lib/storyblok/storyblok-paths';
import { getTodayMs } from '@/lib/utils/today';
import { getStoryWithFallback } from '@/modules/storyblok-content/storyblok-content.cache';
import { notFound } from 'next/navigation';

export const generateStaticParams = () => getPublishedSlugParams(WEBSITE_VOLUNTEER_OPENINGS_PATH);

const getOpportunity = (slug: string, lang: string) =>
	getStoryWithFallback<VolunteerOpportunityStory>(getVolunteerOpportunityStoryPath(slug), lang);

export const generateMetadata = async ({ params }: DefaultLayoutPropsWithSlug) => {
	const { lang, slug } = await params;
	const opportunityResult = await getOpportunity(slug, lang);

	return getPageMetadata(
		toWebsiteLanguage(lang),
		`${WEBSITE_VOLUNTEER_OPENINGS_PATH}/${slug}`,
		opportunityResult.success
			? {
					title: opportunityResult.data.content.title,
					description: getVolunteerOpportunitySummary(opportunityResult.data.content),
				}
			: {},
	);
};

export default async function VolunteerOpeningPage({ params }: DefaultLayoutPropsWithSlug) {
	const { slug, lang, currency } = await params;
	const [opportunityResult, todayMs] = await Promise.all([getOpportunity(slug, lang), getTodayMs()]);

	if (!opportunityResult.success) {
		return notFound();
	}

	return (
		<VolunteerOpportunityDetail
			opportunity={opportunityResult.data}
			lang={toWebsiteLanguage(lang)}
			currency={toWebsiteCurrency(currency)}
			todayMs={todayMs}
		/>
	);
}
