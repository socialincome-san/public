import type { FocusStory } from '@/components/storyblok/focus/focus.types';
import { getFocusSlug, getFocusTitle } from '@/components/storyblok/focus/focus.utils';
import { FocusesOverview } from '@/components/storyblok/focus/focuses-overview';
import { JournalPageShell } from '@/components/storyblok/journal/journal-page-shell';
import { ProgramsOverview } from '@/components/storyblok/program/programs-overview';
import { getWebsiteBasePath, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { Button } from '@socialincome/design-system/actions/button/button';
import { Callout } from '@socialincome/design-system/data-display/callout/callout';
import { PersonCircles } from '@socialincome/design-system/data-display/person-circles/person-circles';
import { SDG_GOALS, SdgBadge, type SdgGoal } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import { Separator } from '@socialincome/design-system/data-display/separator/separator';
import { LeadSection } from '@socialincome/design-system/layout/lead-section/lead-section';
import { SpotlightHero } from '@socialincome/design-system/layout/spotlight-hero/spotlight-hero';
import { PersonNav } from '@socialincome/design-system/navigation/person-nav/person-nav';
import { getTranslations } from 'next-intl/server';
import NextLink from 'next/link';
import { notFound } from 'next/navigation';
import { loadSdgGoals } from './load-sdg-goals';
import { SdgSection } from './sdg-section';
import { getNeighborGoals, getSdgPath, getUnSdgUrl, SDG_TARGETS } from './sdg.utils';

const FOCUSES_SECTION_ID = 'focuses';
const PROGRAMS_SECTION_ID = 'programs';

type Props = {
	goal: SdgGoal;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const SdgDetail = async ({ goal, lang, currency }: Props) => {
	const [t, { goals, statsByPortalSlug }] = await Promise.all([getTranslations('website-sdg'), loadSdgGoals(lang)]);
	const summary = goals.find((item) => item.goal === goal);

	if (!summary) {
		notFound();
	}

	const { focuses, focusSlugsWithPrograms, programs, recipientsCount } = summary;
	const basePath = getWebsiteBasePath(lang, currency);
	const focusesPath = `${basePath}/focuses`;
	const getTitle = (item: SdgGoal) => t(`goals.${item}.title`);
	const getLabel = (item: SdgGoal) => t('label', { goal: item, title: getTitle(item) });
	const hasFocuses = focuses.length > 0;
	const hasPrograms = programs.length > 0;
	const { previous, next } = getNeighborGoals(goal);

	const toCircle = (focus: FocusStory) => ({
		label: getFocusTitle(focus.content),
		href: `${focusesPath}/${getFocusSlug(focus)}`,
	});
	const hasProgram = (focus: FocusStory) => focusSlugsWithPrograms.has(focus.content.portalSlug.trim());
	const toNeighbor = (neighbor: SdgGoal, label: string) => ({
		label,
		name: getTitle(neighbor),
		shortName: t('short', { goal: neighbor }),
		href: getSdgPath(lang, currency, neighbor),
		visual: <SdgBadge goal={neighbor} />,
	});

	const stats = [
		...(hasFocuses ? [{ value: String(focuses.length), label: t('stats.focuses', { count: focuses.length }) }] : []),
		...(hasPrograms
			? [
					{ value: String(programs.length), label: t('stats.programs', { count: programs.length }) },
					{
						value: String(recipientsCount),
						label: t('stats.recipients', { count: recipientsCount }),
						description: t('detail.recipients-description'),
					},
				]
			: []),
	];
	const action = hasPrograms
		? { label: t('detail.action-programs'), href: `#${PROGRAMS_SECTION_ID}` }
		: hasFocuses
			? { label: t('detail.action-focuses'), href: `#${FOCUSES_SECTION_ID}` }
			: { label: t('detail.action-all-focuses'), href: focusesPath };

	return (
		<>
			<SpotlightHero
				eyebrow={{ label: t('detail.eyebrow', { goal }) }}
				title={getTitle(goal)}
				description={t(`goals.${goal}.statement`)}
				stats={stats}
				action={action}
				links={[{ label: t('detail.un-link', { goal }), href: getUnSdgUrl(lang, goal) }]}
				externalLinkLabel={t('opens-in-new-tab')}
				visual={
					<PersonCircles
						center={<SdgBadge goal={goal} size="fill" label={getLabel(goal)} />}
						activeCircles={focuses.filter(hasProgram).map(toCircle)}
						interestedCircles={focuses.filter((focus) => !hasProgram(focus)).map(toCircle)}
						legend={{ active: t('detail.legend-active'), interested: t('detail.legend-interested') }}
						more={{
							href: `#${FOCUSES_SECTION_ID}`,
							getLabel: (count) => t('detail.focuses-more', { count }),
						}}
					/>
				}
				footer={
					<PersonNav
						label={t('nav.label')}
						previous={toNeighbor(previous, t('nav.previous'))}
						next={toNeighbor(next, t('nav.next'))}
						all={{ label: t('nav.all'), count: SDG_GOALS.length, href: getSdgPath(lang, currency) }}
					/>
				}
			/>
			<JournalPageShell>
				<LeadSection label={t('detail.lead-label')} rest={t(`goals.${goal}.why-rest`)}>
					{t(`goals.${goal}.why`)}
				</LeadSection>
				<Separator />
				<SdgSection id={FOCUSES_SECTION_ID} title={t('detail.focuses-title')}>
					{hasFocuses ? (
						<FocusesOverview
							focuses={focuses}
							lang={lang}
							currency={currency}
							searchParams={Promise.resolve({})}
							showFilters={false}
						/>
					) : (
						<Callout
							title={t('detail.focuses-empty')}
							action={
								<Button asChild variant="outline" size="sm">
									<NextLink href={focusesPath}>{t('detail.action-all-focuses')}</NextLink>
								</Button>
							}
						/>
					)}
				</SdgSection>
				{hasFocuses ? (
					<>
						<Separator />
						<SdgSection id={PROGRAMS_SECTION_ID} title={t('detail.programs-title')}>
							{hasPrograms ? (
								<ProgramsOverview
									programs={programs}
									statsByPortalSlug={statsByPortalSlug}
									lang={lang}
									currency={currency}
								/>
							) : (
								<Callout title={t('detail.programs-empty')} />
							)}
						</SdgSection>
					</>
				) : null}
				<Separator />
				<LeadSection
					label={t('detail.target-title', { target: SDG_TARGETS[goal] })}
					rest={t.rich('detail.target-source', {
						goal,
						link: (chunks) => <NextLink href={getUnSdgUrl(lang, goal)}>{chunks}</NextLink>,
					})}
				>
					{t('detail.target-quote', { target: t(`goals.${goal}.target`) })}
				</LeadSection>
				<Separator />
				<SdgSection title={t('detail.all-goals-title')}>
					<ul className="flex flex-wrap gap-2">
						{SDG_GOALS.map((item) => (
							<li key={item}>
								<SdgBadge
									goal={item}
									size="lg"
									label={getLabel(item)}
									href={getSdgPath(lang, currency, item)}
									current={item === goal}
								/>
							</li>
						))}
					</ul>
				</SdgSection>
			</JournalPageShell>
		</>
	);
};
