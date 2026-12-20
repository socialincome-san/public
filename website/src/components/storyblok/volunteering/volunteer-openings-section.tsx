import { VolunteerOpeningCards } from '@/components/storyblok/volunteering/volunteer-opening-cards';
import {
	getOpenVolunteerOpportunities,
	type VolunteerOpeningFilter,
} from '@/components/storyblok/volunteering/volunteer-opportunity.utils';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getCircleLabel, getPersonFirstName } from '@/lib/storyblok/storyblok-utils';
import { getTodayMs } from '@/lib/utils/today';
import {
	getCircleLabelsAction,
	getPersonsByUuidsAction,
	getVolunteerOpportunitiesAction,
} from '@/modules/storyblok-content/storyblok-content.actions';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import type { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';
import type { ComponentProps } from 'react';

type Props = {
	// Without it every open role is listed
	filter?: VolunteerOpeningFilter;
	// Replaces the title a filtered section writes itself
	title?: string;
	smallCards?: boolean;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	placement?: 'page' | 'article';
	margins?: Pick<ComponentProps<typeof BlockWrapper>, 'marginTop' | 'marginBottom'>;
	editableProps?: ReturnType<typeof storyblokEditable>;
};

const getFilterTitle = async (
	filter: VolunteerOpeningFilter,
	lang: WebsiteLanguage,
	circleLabels: Record<string, string> | undefined,
) => {
	const t = await getTranslations('website-common');

	switch (filter.by) {
		case 'circle':
			return t('volunteering.title-circle', { circle: getCircleLabel(filter.circle, circleLabels) });
		case 'person': {
			const personsResult = await getPersonsByUuidsAction({ language: lang, values: [filter.personUuid] });
			const person = personsResult.success ? personsResult.data[0] : undefined;

			return person ? t('volunteering.title-person', { name: getPersonFirstName(person) }) : undefined;
		}
		case 'countryOffice':
			return t('volunteering.title-country-office');
	}
};

/**
 * The open roles, as cards that link to each opening. With a filter it belongs to the page of a circle, a person or
 * a country. There and in an article it is hidden while there is no opening to show.
 */
export const VolunteerOpeningsSection = async ({
	filter,
	title,
	smallCards,
	lang,
	currency,
	placement = 'page',
	margins,
	editableProps,
}: Props) => {
	const [opportunitiesResult, circleLabelsResult, todayMs] = await Promise.all([
		getVolunteerOpportunitiesAction(lang),
		getCircleLabelsAction(lang),
		getTodayMs(),
	]);
	if (!opportunitiesResult.success) {
		return null;
	}
	// TEMP-OPENINGS-CHECK: gives every opening the Sierra Leone office locally, remove before committing
	const checkData =
		process.env.NODE_ENV === 'development'
			? opportunitiesResult.data.map((story) => ({ ...story, content: { ...story.content, countryOffice: 'sl' } }))
			: opportunitiesResult.data;
	const openings = getOpenVolunteerOpportunities(checkData, todayMs, filter);
	const isPageSubject = !filter && placement === 'page';
	// Only the page that lists every role says that there is none
	if (!isPageSubject && openings.length === 0) {
		return null;
	}
	const circleLabels = circleLabelsResult.success ? circleLabelsResult.data : undefined;
	const customTitle = title?.trim();
	const heading = !customTitle && filter ? await getFilterTitle(filter, lang, circleLabels) : customTitle;

	const section = (
		<div className="flex flex-col gap-8">
			{heading ? (
				// On their own page the openings are the subject; elsewhere they are one section of another page
				<SectionHeading align="left" {...(isPageSubject ? { size: 2 } : { size: 4, bold: true })}>
					{heading}
				</SectionHeading>
			) : null}
			<VolunteerOpeningCards
				openings={openings}
				lang={lang}
				currency={currency}
				circleLabels={circleLabels}
				smallCards={smallCards}
				hideCircle={filter?.by === 'circle'}
				columns={placement === 'article' ? 'two' : 'auto'}
			/>
		</div>
	);

	if (placement === 'article') {
		// `not-prose` keeps the article's text styles off the heading and the cards
		return (
			<div className="not-prose my-8" {...editableProps}>
				{section}
			</div>
		);
	}

	return (
		<BlockWrapper {...margins} {...editableProps}>
			{section}
		</BlockWrapper>
	);
};
