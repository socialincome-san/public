import { CountryFlag } from '@/components/country-flag';
import { JournalArticleCard } from '@/components/storyblok/journal/article-card';
import { JournalPageShell } from '@/components/storyblok/journal/journal-page-shell';
import { MoreArticlesButton } from '@/components/storyblok/journal/more-articles-button';
import { PersonBio } from '@/components/storyblok/journal/person-bio';
import { PersonHero } from '@/components/storyblok/journal/person-hero';
import { PersonUniversities } from '@/components/storyblok/journal/person-universities';
import { PersonCarousel } from '@/components/storyblok/shared/person-carousel';
import type { University } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency } from '@/lib/i18n/utils';
import { getBioSegments } from '@/lib/storyblok/person-bio';
import { getPersonAvatarSrc, getPersonDisplayName, getPersonFirstName } from '@/lib/storyblok/storyblok-utils';
import type { JournalPersonPageData } from '@/modules/journal/journal.types';
import { ShowMoreToggle } from '@socialincome/design-system/actions/show-more-toggle/show-more-toggle';
import {
	ContributionCard,
	ContributionCardPerson,
} from '@socialincome/design-system/data-display/contribution-card/contribution-card';
import {
	EventCard,
	type EventCardEvent,
	type EventCardLabels,
} from '@socialincome/design-system/data-display/event-card/event-card';
import { Separator } from '@socialincome/design-system/data-display/separator/separator';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import type { ISbStoryData } from '@storyblok/js';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

const ARTICLES_PREVIEW_COUNT = 3;

type Props = Pick<
	JournalPersonPageData,
	| 'person'
	| 'articles'
	| 'contributions'
	| 'assessments'
	| 'codeContributions'
	| 'documents'
	| 'otherPersons'
	| 'neighbors'
	| 'activePeopleCount'
	| 'pathname'
	| 'showMoreArticlesLink'
	| 'roleLabels'
	| 'circleLabels'
	| 'projectLabels'
	| 'workStyleLabels'
	| 'universityVolunteerCounts'
> & {
	lang: string;
	currency: WebsiteCurrency;
	todayMs: number;
	// The past events the person is listed on or organized
	pastEvents?: { events: EventCardEvent[]; labels: EventCardLabels };
	// The past events the person organized. The link opens the details of the event's card among `pastEvents`.
	organizedEvents?: { id: string; title: string; date: string; href?: string }[];
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
	<section className="space-y-8">
		<SectionHeading align="left" size={4} bold>
			{title}
		</SectionHeading>
		{children}
	</section>
);

export const PersonProfile = ({
	person,
	articles,
	contributions,
	assessments,
	codeContributions,
	documents,
	otherPersons,
	neighbors,
	activePeopleCount,
	lang,
	currency,
	pathname,
	showMoreArticlesLink,
	roleLabels,
	circleLabels,
	projectLabels,
	workStyleLabels,
	universityVolunteerCounts,
	todayMs,
	pastEvents,
	organizedEvents = [],
}: Props) => {
	const t = useTranslations('website-journal');
	const shortName = getPersonFirstName(person);
	// A university stays a bare uuid on the live site while it is unpublished
	const universities = (person.content.universities ?? []).filter(
		(university): university is ISbStoryData<University> => typeof university !== 'string',
	);
	// A line separates each section from the one before it, so the first section on the page has none
	const hasIntro = getBioSegments(person.content.bio).length > 0 || universities.length > 0;
	const personName = getPersonDisplayName(person);
	const contributionPerson = () => (
		<ContributionCardPerson name={shortName} fullName={personName} imageSrc={getPersonAvatarSrc(person)} />
	);
	const bold = (chunks: ReactNode) => <strong>{chunks}</strong>;
	const contributionCardLabels = {
		// The card fills in the numbers as rows are revealed
		showMoreLabel: t('person.contributions-show-more', { count: '{count}' }),
		counterLabel: t('person.contributions-counter', { shown: '{shown}', total: '{total}' }),
	};
	const hasContributions =
		contributions.length > 0 ||
		assessments.length > 0 ||
		documents.length > 0 ||
		codeContributions.items.length > 0 ||
		organizedEvents.length > 0;
	const hasArticles = articles.length > 0;

	return (
		<>
			<PersonHero
				person={person}
				neighbors={neighbors}
				activePeopleCount={activePeopleCount}
				roleLabels={roleLabels}
				circleLabels={circleLabels}
				projectLabels={projectLabels}
				workStyleLabels={workStyleLabels}
				lang={lang}
				currency={currency}
				todayMs={todayMs}
			/>
			<JournalPageShell>
				<PersonBio
					label={t('person.about', { name: shortName })}
					bio={person.content.bio}
					footer={
						universities.length > 0 ? (
							<PersonUniversities universities={universities} volunteerCounts={universityVolunteerCounts} />
						) : undefined
					}
				/>

				{hasContributions && (
					<>
						{hasIntro && <Separator />}
						<Section title={t('person.contributions-title')}>
							{/* One card per kind of contribution; they sit side by side where there is room */}
							<div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] items-start gap-3 sm:gap-4">
								{contributions.length > 0 && (
									<ContributionCard
										summary={t.rich('person.contributions-pages', {
											count: contributions.length,
											person: contributionPerson,
											b: bold,
										})}
										items={contributions.map((contribution) => ({
											title: contribution.title,
											href: contribution.href,
											badges: contribution.roles,
										}))}
										{...contributionCardLabels}
									/>
								)}
								{assessments.length > 0 && (
									<ContributionCard
										summary={t.rich('person.contributions-assessments', {
											count: assessments.length,
											person: contributionPerson,
											b: bold,
										})}
										items={assessments.map((assessment) => ({
											title: assessment.title,
											href: assessment.href,
											icon: assessment.countryCode ? (
												<CountryFlag country={assessment.countryCode} size="md" decorative />
											) : undefined,
											badges: assessment.roles.map((role) => t(`person.contributions-assessment-${role}`)),
										}))}
										{...contributionCardLabels}
									/>
								)}
								{documents.length > 0 && (
									<ContributionCard
										summary={t.rich('person.contributions-documents', {
											count: documents.length,
											person: contributionPerson,
											b: bold,
										})}
										items={documents}
										{...contributionCardLabels}
									/>
								)}
								{codeContributions.items.length > 0 && (
									<ContributionCard
										summary={t.rich('person.contributions-code', {
											count: codeContributions.total,
											person: contributionPerson,
											b: bold,
										})}
										items={codeContributions.items.map((contribution) => ({
											title: contribution.title,
											href: contribution.url,
											external: true,
											badges: [t(`person.contributions-code-${contribution.role}`)],
										}))}
										totalCount={codeContributions.total}
										externalLinkLabel={t('person.opens-in-new-tab')}
										{...contributionCardLabels}
									/>
								)}
								{organizedEvents.length > 0 && (
									<ContributionCard
										summary={t.rich('person.contributions-events', {
											count: organizedEvents.length,
											person: contributionPerson,
											b: bold,
										})}
										items={organizedEvents.map(({ date, ...event }) => ({ ...event, badges: [date] }))}
										{...contributionCardLabels}
									/>
								)}
							</div>
						</Section>
					</>
				)}

				{hasArticles && (
					<>
						{(hasIntro || hasContributions) && <Separator />}
						<Section title={t('person.articles', { name: shortName })}>
							<ShowMoreToggle
								layout="grid"
								initialCount={ARTICLES_PREVIEW_COUNT}
								showMoreLabel={t('person.articles-show-all', { count: articles.length })}
								showLessLabel={t('person.articles-show-fewer')}
							>
								{articles.map((article) => (
									<JournalArticleCard
										key={article.uuid}
										lang={lang}
										currency={currency}
										article={article}
										videoLabel={t('badge.video')}
									/>
								))}
							</ShowMoreToggle>
							{showMoreArticlesLink && <MoreArticlesButton label={t('overview.more-articles')} pathname={pathname} />}
						</Section>
					</>
				)}

				{pastEvents && (
					<>
						{(hasIntro || hasContributions || hasArticles) && <Separator />}
						<Section title={t('person.events', { name: shortName })}>
							<ul className="flex max-w-2xl flex-col gap-4">
								{pastEvents.events.map((event) => (
									<li key={event.id}>
										<EventCard event={event} format="small" labels={pastEvents.labels} />
									</li>
								))}
							</ul>
						</Section>
					</>
				)}

				{otherPersons.length > 0 && (
					<>
						{(hasIntro || hasContributions || hasArticles || pastEvents) && <Separator />}
						<Section title={t('person.more-people')}>
							<PersonCarousel persons={otherPersons} personLink={{ lang, currency }} size="small" roleLabels={roleLabels} />
						</Section>
					</>
				)}
			</JournalPageShell>
		</>
	);
};
