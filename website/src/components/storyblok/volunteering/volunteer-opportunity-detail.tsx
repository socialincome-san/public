import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { FaqSelectionContent } from '@/components/content-blocks/faq-selection-content';
import { resolveFaqItems } from '@/components/content-blocks/faq-selection.utils';
import { RichTextRenderer } from '@/components/storyblok/rich-text-renderer';
import {
	getVolunteerOpportunityHours,
	getVolunteerOpportunityTitle,
	type VolunteerOpportunityStory,
} from '@/components/storyblok/volunteering/volunteer-opportunity.utils';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath, WEBSITE_VOLUNTEER_OPENINGS_PATH } from '@/lib/storyblok/storyblok-paths';
import { isRichTextDoc } from '@/lib/storyblok/storyblok-richtext';
import {
	createWebsiteCirclePath,
	createWebsitePersonLink,
	formatStoryblokDateMedium,
	getCircleLabel,
	getOptionCode,
	getPersonAvatarSrc,
	getStoryblokPeriodStatus,
	isResolvedRelation,
} from '@/lib/storyblok/storyblok-utils';
import { getCircleLabelsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { TextLink } from '@socialincome/design-system/actions/text-link/text-link';
import { PersonPill } from '@socialincome/design-system/data-display/person-pill/person-pill';
import { StatGrid } from '@socialincome/design-system/data-display/stat-grid/stat-grid';
import { Stat } from '@socialincome/design-system/data-display/stat/stat';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { SplitSection, SplitSectionCard } from '@socialincome/design-system/layout/split-section/split-section';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

type Props = {
	opportunity: VolunteerOpportunityStory;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	todayMs: number;
};

export const VolunteerOpportunityDetail = async ({ opportunity, lang, currency, todayMs }: Props) => {
	const { content, slug } = opportunity;
	const title = getVolunteerOpportunityTitle(opportunity);
	const [t, tFaq, circleLabelsResult, breadcrumbLinks] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('website-faq'),
		getCircleLabelsAction(lang),
		buildBreadcrumbLinks({
			// The story is kept with the globals; its page is below the openings overview
			fullSlug: getPageStoryPath(`${WEBSITE_VOLUNTEER_OPENINGS_PATH}/${slug}`),
			currentLabel: title,
			lang,
			currency,
		}),
	]);
	const circleLabels = circleLabelsResult.success ? circleLabelsResult.data : undefined;
	const circleLink = (code: string) => (
		<TextLink href={createWebsiteCirclePath(code, lang, currency)}>{getCircleLabel(code, circleLabels)}</TextLink>
	);

	const circle = getOptionCode(content.circle);
	const onboardingCircle = getOptionCode(content.onboardingCircle);
	const hours = getVolunteerOpportunityHours(content);
	const startDate = formatStoryblokDateMedium(content.postingStart, lang);
	const endDate = formatStoryblokDateMedium(content.postingEnd, lang);
	const facts = [
		...(circle ? [{ label: t('volunteering.circle'), value: circleLink(circle) }] : []),
		...(hours ? [{ label: t('volunteering.hours-label'), value: hours }] : []),
		...(onboardingCircle ? [{ label: t('volunteering.onboarding'), value: circleLink(onboardingCircle) }] : []),
	];

	const period = getStoryblokPeriodStatus(content.postingStart, content.postingEnd, todayMs);
	const status =
		period === 'current'
			? {
					text: endDate ? t('volunteering.open-until', { date: endDate }) : t('volunteering.open'),
					variant: 'confirm' as const,
				}
			: {
					text: period === 'upcoming' ? t('volunteering.opens-on', { date: startDate }) : t('volunteering.closed'),
					variant: 'secondary' as const,
				};

	const contacts = [
		{ person: content.directColleague, role: t('volunteering.direct-colleague') },
		{ person: content.contactPerson, role: t('volunteering.contact-person') },
	].flatMap(({ person, role }) => (typeof person === 'object' && isResolvedRelation(person) ? [{ person, role }] : []));
	const faqItems = resolveFaqItems(content.faq ?? []);

	return (
		<>
			<Breadcrumb links={breadcrumbLinks} />
			<BlockWrapper marginTop="none" marginBottom="lg" {...storyblokEditable(content)}>
				<SplitSection
					eyebrow={t('volunteering.eyebrow')}
					headline={title}
					headingLevel={1}
					intro={
						isRichTextDoc(content.text) ? (
							<div className="text-foreground text-lg">
								<RichTextRenderer richTextDocument={content.text} />
							</div>
						) : undefined
					}
				>
					<SplitSectionCard title={t('volunteering.facts-title')} headingLevel={2} status={status}>
						{facts.length > 0 ? (
							<StatGrid>
								{facts.map(({ label, value }) => (
									<Stat key={label} label={label} value={value} size="lg" />
								))}
							</StatGrid>
						) : null}
					</SplitSectionCard>
					{contacts.length > 0 ? (
						<SplitSectionCard title={t('volunteering.contacts-title')} headingLevel={2}>
							<ul className="flex flex-col items-start gap-3">
								{contacts.map(({ person, role }) => {
									const avatarSrc = getPersonAvatarSrc(person);
									const { firstName, lastName, fullName } = person.content;

									return (
										<li key={role} className="flex max-w-full">
											<PersonPill
												firstName={firstName || fullName}
												// The full name already ends with the last name
												lastName={firstName ? lastName : undefined}
												subline={role}
												image={avatarSrc ? { src: avatarSrc, alt: '' } : null}
												href={createWebsitePersonLink(person.slug, lang, currency)}
											/>
										</li>
									);
								})}
							</ul>
						</SplitSectionCard>
					) : null}
				</SplitSection>
			</BlockWrapper>
			{faqItems.length > 0 ? (
				<BlockWrapper marginTop="none">
					<FaqSelectionContent heading={tFaq('title')} items={faqItems} />
				</BlockWrapper>
			) : null}
		</>
	);
};
