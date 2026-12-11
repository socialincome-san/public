import { blockMargins } from '@/components/content-blocks/block-margins';
import {
	getVolunteerOpportunityHours,
	getVolunteerOpportunitySummary,
	getVolunteerOpportunityTitle,
	isVolunteerOpportunityOpen,
} from '@/components/storyblok/volunteering/volunteer-opportunity.utils';
import type { VolunteerOpportunityGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsiteVolunteerOpeningLink,
	formatStoryblokDateMedium,
	getCircleLabel,
	getOptionCode,
} from '@/lib/storyblok/storyblok-utils';
import { getTodayMs } from '@/lib/utils/today';
import {
	getCircleLabelsAction,
	getVolunteerOpportunitiesAction,
} from '@/modules/storyblok-content/storyblok-content.actions';
import { LinkCard } from '@socialincome/design-system/data-display/link-card/link-card';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { CardGrid, CardGridItem } from '@socialincome/design-system/layout/card-grid/card-grid';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

type Props = {
	blok: VolunteerOpportunityGrid;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const VolunteerOpportunityGridBlock = async ({ blok, lang, currency }: Props) => {
	const [opportunitiesResult, circleLabelsResult, todayMs, t] = await Promise.all([
		getVolunteerOpportunitiesAction(lang),
		getCircleLabelsAction(lang),
		getTodayMs(),
		getTranslations('website-common'),
	]);
	if (!opportunitiesResult.success) {
		return null;
	}
	const circleLabels = circleLabelsResult.success ? circleLabelsResult.data : undefined;
	const openings = opportunitiesResult.data.filter(({ content }) => isVolunteerOpportunityOpen(content, todayMs));

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<div className="flex flex-col gap-8">
				{blok.title ? (
					<SectionHeading align="left" size={2}>
						{blok.title}
					</SectionHeading>
				) : null}
				<CardGrid emptyMessage={t('volunteering.empty')}>
					{openings.map((opportunity) => {
						const { uuid, slug, content } = opportunity;
						const circle = getOptionCode(content.circle);
						const hours = getVolunteerOpportunityHours(content);
						const endDate = formatStoryblokDateMedium(content.postingEnd, lang);

						return (
							<CardGridItem key={uuid}>
								<LinkCard
									title={getVolunteerOpportunityTitle(opportunity)}
									href={createWebsiteVolunteerOpeningLink(slug, lang, currency)}
									badge={circle ? getCircleLabel(circle, circleLabels) : undefined}
									{...(blok.smallCards
										? {}
										: {
												description: getVolunteerOpportunitySummary(content) || undefined,
												details: [
													...(hours ? [t('volunteering.hours', { hours })] : []),
													...(endDate ? [t('volunteering.open-until', { date: endDate })] : []),
												],
											})}
								/>
							</CardGridItem>
						);
					})}
				</CardGrid>
			</div>
		</BlockWrapper>
	);
};
