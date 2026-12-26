import {
	getVolunteerOpportunityHours,
	getVolunteerOpportunitySummary,
	getVolunteerOpportunityTitle,
	type VolunteerOpportunityStory,
} from '@/components/storyblok/volunteering/volunteer-opportunity.utils';
import type { WebsiteCurrency } from '@/lib/i18n/utils';
import {
	createWebsiteVolunteerOpeningLink,
	formatStoryblokDateMedium,
	getCircleLabel,
	getOptionCode,
} from '@/lib/storyblok/storyblok-utils';
import { LinkCard } from '@socialincome/design-system/data-display/link-card/link-card';
import { CardGrid, CardGridItem } from '@socialincome/design-system/layout/card-grid/card-grid';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';

type Props = {
	openings: VolunteerOpportunityStory[];
	lang: string;
	currency: WebsiteCurrency;
	circleLabels?: Record<string, string>;
	// Compact cards with the title and circle only
	smallCards?: boolean;
	// Where the heading above already names the circle
	hideCircle?: boolean;
	columns?: ComponentProps<typeof CardGrid>['columns'];
};

export const VolunteerOpeningCards = ({
	openings,
	lang,
	currency,
	circleLabels,
	smallCards = false,
	hideCircle = false,
	columns,
}: Props) => {
	const t = useTranslations('website-common');

	return (
		<CardGrid emptyMessage={t('volunteering.empty')} columns={columns}>
			{openings.map((opportunity) => {
				const { uuid, slug, content } = opportunity;
				const circle = hideCircle ? '' : getOptionCode(content.circle);
				const hours = getVolunteerOpportunityHours(content);
				const endDate = formatStoryblokDateMedium(content.postingEnd, lang);

				return (
					<CardGridItem key={uuid}>
						<LinkCard
							title={getVolunteerOpportunityTitle(opportunity)}
							href={createWebsiteVolunteerOpeningLink(slug, lang, currency)}
							badge={circle ? getCircleLabel(circle, circleLabels) : undefined}
							{...(smallCards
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
	);
};
