import { blockMargins } from '@/components/content-blocks/block-margins';
import { VolunteerOpeningsSection } from '@/components/storyblok/volunteering/volunteer-openings-section';
import { getVolunteerOpeningFilter } from '@/components/storyblok/volunteering/volunteer-opportunity.utils';
import type { VolunteerOpportunityGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { storyblokEditable } from '@storyblok/react';

type Props = {
	blok: VolunteerOpportunityGrid;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	placement?: 'page' | 'article';
};

export const VolunteerOpportunityGridBlock = ({ blok, lang, currency, placement }: Props) => (
	<VolunteerOpeningsSection
		filter={getVolunteerOpeningFilter(blok)}
		title={blok.title}
		smallCards={blok.smallCards}
		lang={lang}
		currency={currency}
		placement={placement}
		margins={blockMargins(blok)}
		editableProps={storyblokEditable(blok)}
	/>
);
