import { JournalPageShell } from '@/components/storyblok/journal/journal-page-shell';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { SdgGoal } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import { SdgCard } from '@socialincome/design-system/data-display/sdg-card/sdg-card';
import { SdgWheel } from '@socialincome/design-system/data-display/sdg-wheel/sdg-wheel';
import { Separator } from '@socialincome/design-system/data-display/separator/separator';
import { CardGrid, CardGridItem } from '@socialincome/design-system/layout/card-grid/card-grid';
import { LeadSection } from '@socialincome/design-system/layout/lead-section/lead-section';
import { SpotlightHero } from '@socialincome/design-system/layout/spotlight-hero/spotlight-hero';
import { getTranslations } from 'next-intl/server';
import { loadSdgGoals } from './load-sdg-goals';
import { SdgSection } from './sdg-section';
import { getSdgPath, getUnSdgUrl } from './sdg.utils';

const GOALS_SECTION_ID = 'goals';

type Props = {
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const SdgOverview = async ({ lang, currency }: Props) => {
	const [t, { goals, totals }] = await Promise.all([getTranslations('website-sdg'), loadSdgGoals(lang)]);
	const getTitle = (goal: SdgGoal) => t(`goals.${goal}.title`);

	return (
		<>
			<SpotlightHero
				eyebrow={{ label: t('overview.eyebrow') }}
				title={t('overview.title')}
				description={t('overview.description')}
				stats={[
					{ value: String(totals.focusesCount), label: t('stats.focuses', { count: totals.focusesCount }) },
					{ value: String(totals.programsCount), label: t('stats.programs', { count: totals.programsCount }) },
					{
						value: String(totals.recipientsCount),
						label: t('stats.recipients', { count: totals.recipientsCount }),
						description: t('detail.recipients-description'),
					},
				]}
				action={{ label: t('overview.action'), href: `#${GOALS_SECTION_ID}` }}
				links={[{ label: t('overview.un-link'), href: getUnSdgUrl(lang) }]}
				externalLinkLabel={t('opens-in-new-tab')}
				visual={
					<SdgWheel
						items={goals.map(({ goal, focuses }) => ({
							goal,
							label: t('label', { goal, title: getTitle(goal) }),
							href: getSdgPath(lang, currency, goal),
							active: focuses.length > 0,
						}))}
						value={String(totals.goalsCount)}
						caption={t('overview.wheel-caption')}
						legend={{ active: t('overview.wheel-active'), inactive: t('overview.wheel-inactive') }}
					/>
				}
			/>
			<JournalPageShell>
				<LeadSection label={t('overview.lead-label')} rest={t('overview.lead-rest')}>
					{t('overview.lead')}
				</LeadSection>
				<Separator />
				<SdgSection id={GOALS_SECTION_ID} title={t('overview.goals-title')}>
					<CardGrid emptyMessage="">
						{goals.map(({ goal, focuses, programs }) => (
							<CardGridItem key={goal}>
								<SdgCard
									goal={goal}
									title={getTitle(goal)}
									description={t(`goals.${goal}.statement`)}
									href={getSdgPath(lang, currency, goal)}
									meta={
										focuses.length > 0
											? t('overview.card-meta', { focuses: focuses.length, programs: programs.length })
											: t('overview.card-meta-none')
									}
								/>
							</CardGridItem>
						))}
					</CardGrid>
				</SdgSection>
			</JournalPageShell>
		</>
	);
};
