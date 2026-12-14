import { JournalPageShell } from '@/components/storyblok/journal/journal-page-shell';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { SdgGoal } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import { SdgCard } from '@socialincome/design-system/data-display/sdg-card/sdg-card';
import { SdgIconGrid } from '@socialincome/design-system/data-display/sdg-icon-grid/sdg-icon-grid';
import { Separator } from '@socialincome/design-system/data-display/separator/separator';
import { CardGrid, CardGridItem } from '@socialincome/design-system/layout/card-grid/card-grid';
import { LeadSection } from '@socialincome/design-system/layout/lead-section/lead-section';
import { SpotlightHero } from '@socialincome/design-system/layout/spotlight-hero/spotlight-hero';
import { getTranslations } from 'next-intl/server';
import { loadSdgGoals } from './load-sdg-goals';
import { getSdgIconUrl } from './sdg-icons';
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
					{ value: String(totals.goalsCount), label: t('stats.goals') },
					{
						value: String(totals.focusesCount),
						label: t('stats.focuses', { count: totals.focusesCount }),
						description: t('stats.focuses-description'),
					},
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
					<SdgIconGrid
						items={goals.map(({ goal, focuses }) => {
							const label = t('label', { goal, title: getTitle(goal) });
							const imageSrc = getSdgIconUrl(lang, goal);

							return focuses.length > 0
								? { goal, label, imageSrc, href: getSdgPath(lang, currency, goal) }
								: { goal, label: t('overview.goal-inactive', { label }), imageSrc };
						})}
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
									imageSrc={getSdgIconUrl(lang, goal)}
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
