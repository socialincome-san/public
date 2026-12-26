import { blockMargins } from '@/components/content-blocks/block-margins';
import { getCountryPageHrefs } from '@/components/country-eligibility/country-page-hrefs';
import { CountryFlag } from '@/components/country-flag';
import { CreateProgramButton } from '@/components/create-program-wizard/create-program-button';
import { CONDITION_TEXT_KEYS, COUNTRY_CONDITION_KEYS } from '@/components/create-program-wizard/step-1/country-conditions';
import { WIDE_BREAKOUT_CLASSES } from '@/components/storyblok/journal/rich-text/image-with-caption';
import type { CountryCode } from '@/generated/prisma/enums';
import { isMessageKey } from '@/lib/i18n/message-keys';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { toCountryCode } from '@/lib/types/country';
import { COUNTRY_CONTINENTS } from '@/lib/types/country-continents';
import { getCountryEligibilityAction, getCountryPageStatsAction } from '@/modules/countries/country.actions';
import { CountryCondition, type CountryEligibilityRow } from '@/modules/countries/country.types';
import { LinkPill } from '@socialincome/design-system/actions/link-pill/link-pill';
import { cn } from '@socialincome/design-system/cn';
import { Assessment, AssessmentItem, AssessmentNote } from '@socialincome/design-system/data-display/assessment/assessment';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import { ScoreGauge } from '@socialincome/design-system/data-display/score-gauge/score-gauge';
import { Stat } from '@socialincome/design-system/data-display/stat/stat';
import { StatusCard } from '@socialincome/design-system/data-display/status-card/status-card';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getMessages, getTranslations } from 'next-intl/server';
import type { ComponentProps, ReactNode } from 'react';

// Mirrors the `countryReadiness` component in Storyblok. Replace it with the generated type the next time
// the Storyblok types are regenerated.
export type CountryReadinessBlok = {
	country?: number | string;
	wide?: boolean;
	showDetails?: boolean;
	showStartProgram?: boolean;
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'countryReadiness';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

type Props = {
	blok: CountryReadinessBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// On a page the block has margins of its own, in a journal article it sits in the text column
	placement?: 'page' | 'article';
};

type ConditionDetails = CountryEligibilityRow['cash']['details'];

const CONDITION_STATUS = {
	[CountryCondition.MET]: { status: 'positive', labelKey: 'step1.condition.met' },
	[CountryCondition.NOT_MET]: { status: 'negative', labelKey: 'step1.condition.not_met' },
	[CountryCondition.RESTRICTIONS_APPLY]: { status: 'caution', labelKey: 'step1.condition.restrictions_apply' },
} as const;

export const CountryReadinessBlock = async ({ blok, lang, currency, placement = 'page' }: Props) => {
	const code = toCountryCode(String(blok.country ?? ''));
	if (!code) {
		return null;
	}

	const [result, t, tCountries, messages] = await Promise.all([
		getCountryEligibilityAction(),
		getTranslations('create-program-wizard'),
		getTranslations('countries'),
		getMessages(),
	]);

	const wrap = (content: ReactNode) =>
		placement === 'article' ? (
			// `not-prose` keeps the article's text styles off the card, except its line height
			<div className={cn('not-prose my-10 leading-normal', blok.wide && WIDE_BREAKOUT_CLASSES)} {...storyblokEditable(blok)}>
				{content}
			</div>
		) : (
			<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
				<div className={cn('mx-auto w-full', !blok.wide && 'max-w-2xl')}>{content}</div>
			</BlockWrapper>
		);

	if (!result.success) {
		return wrap(
			<Alert role="status">
				<AlertDescription>{t('country_eligibility_page.unavailable')}</AlertDescription>
			</Alert>,
		);
	}

	// Only African countries are reviewed
	const rows = result.data.filter(({ country }) => COUNTRY_CONTINENTS[country.isoCode] === 'africa');
	const row = rows.find(({ country }) => country.isoCode === code);
	if (!row) {
		return null;
	}

	// Storyblok omits booleans that were never saved, so only an explicit false switches these off
	const showDetails = blok.showDetails !== false;
	const showStartProgram = blok.showStartProgram !== false;
	const country = tCountries(code);
	const metCount = COUNTRY_CONDITION_KEYS.filter((key) => row[key].condition === CountryCondition.MET).length;
	const total = COUNTRY_CONDITION_KEYS.length;
	// German follows Swiss conventions: 1’200
	const numberFormat = new Intl.NumberFormat(lang === 'de' ? 'de-CH' : lang);
	const startButton = (initialCountryCode: CountryCode) => (
		<CreateProgramButton
			label={t('country_readiness.start')}
			initialCountryCode={initialCountryCode}
			variant="outline"
			size="sm"
		/>
	);

	// The texts of the eligibility list, with the country named in the visitor's language
	const describe = ({ translationKey, translationContext }: ConditionDetails) =>
		isMessageKey(messages, 'create-program-wizard', translationKey)
			? t(translationKey, { ...translationContext, country })
			: translationKey;

	const renderSource = (source: ConditionDetails['source']) => {
		const label =
			source?.translationKey && isMessageKey(messages, 'create-program-wizard', source.translationKey)
				? t(source.translationKey, source.translationContext)
				: source?.text;
		if (!label) {
			return undefined;
		}

		return source?.href ? <LinkPill label={label} href={source.href} external /> : <Badge size="lg">{label}</Badge>;
	};

	// Where we are active the card ends with how to start there, elsewhere with the countries to start in instead
	let status: ComponentProps<typeof StatusCard>['status'] = { variant: 'secondary' };
	let alternatives: ComponentProps<typeof AssessmentNote>['options'];
	if (showStartProgram && row.country.isActive) {
		const statsResult = await getCountryPageStatsAction(code);
		// Without the count the line leaves the candidates out, it does not claim there are none
		const candidatesCount = statsResult.success ? statsResult.data.candidatesCount : 0;
		status = {
			text:
				candidatesCount > 0
					? t('country_readiness.start_here_with_candidates', { country, count: candidatesCount })
					: t('country_readiness.start_here', { country }),
			variant: candidatesCount > 0 ? 'confirm' : 'secondary',
			action: startButton(code),
		};
	} else if (showStartProgram) {
		const activeCodes = rows.filter((other) => other.country.isActive).map((other) => other.country.isoCode);
		const [countryPageHrefs, ...statsResults] = await Promise.all([
			getCountryPageHrefs(lang, currency),
			...activeCodes.map((activeCode) => getCountryPageStatsAction(activeCode)),
		]);
		alternatives = activeCodes
			.map((activeCode, index) => {
				const statsResult = statsResults[index];

				return { code: activeCode, stats: statsResult.success ? statsResult.data : undefined };
			})
			// As in the create program dialog: where candidates are waiting first. Last those whose counts failed to load.
			.sort(
				(a, b) =>
					(b.stats?.candidatesCount ?? -1) - (a.stats?.candidatesCount ?? -1) ||
					(b.stats?.activeProgramsCount ?? -1) - (a.stats?.activeProgramsCount ?? -1),
			)
			.map(({ code: activeCode, stats }) => {
				const name = tCountries(activeCode);
				const hasCandidates = (stats?.candidatesCount ?? 0) > 0;
				// Counts that failed to load are left out: zeros would read as an empty country
				const statusText = !stats
					? t('country_readiness.start_here', { country: name })
					: hasCandidates
						? t('step1.candidates_ready_to_enroll', { count: stats.candidatesCount })
						: t('step1.no_candidates');

				return {
					id: activeCode,
					card: (
						<StatusCard
							inset="sm"
							href={countryPageHrefs[activeCode]}
							status={{
								text: statusText,
								variant: hasCandidates ? 'confirm' : 'secondary',
								action: startButton(activeCode),
							}}
						>
							<div className="flex flex-col gap-3">
								<div className="flex items-center gap-2">
									<CountryFlag country={activeCode} size="md" decorative />
									<span className="text-foreground font-medium">{name}</span>
								</div>
								{stats && (
									<div className="grid grid-cols-2 gap-3">
										<Stat label={t('step1.programs')} value={numberFormat.format(stats.activeProgramsCount)} size="lg" />
										<Stat label={t('step1.recipients')} value={numberFormat.format(stats.recipientsCount)} size="lg" />
									</div>
								)}
							</div>
						</StatusCard>
					),
				};
			});
	}

	return wrap(
		<StatusCard status={status}>
			<Assessment
				media={<CountryFlag country={code} decorative />}
				title={t(`country_readiness.headline.${metCount === total ? 'all' : metCount === 0 ? 'none' : 'some'}`, { country })}
				score={
					<ScoreGauge
						value={metCount}
						max={total}
						label={t('country_readiness.score_label')}
						description={t('step1.conditions_met_count', { met: metCount, total })}
					/>
				}
				footer={
					row.country.isActive ? undefined : (
						<AssessmentNote
							title={t('country_readiness.inactive_title')}
							description={t('country_readiness.inactive_text', { country })}
							optionsLabel={t('country_readiness.alternatives_label')}
							options={alternatives}
						/>
					)
				}
			>
				{COUNTRY_CONDITION_KEYS.map((key) => {
					const { condition, details } = row[key];
					const { status: itemStatus, labelKey } = CONDITION_STATUS[condition];

					return (
						<AssessmentItem
							key={key}
							status={itemStatus}
							statusLabel={t(labelKey)}
							title={t(`country_readiness.criteria.${CONDITION_TEXT_KEYS[key]}`)}
							action={showDetails ? renderSource(details.source) : undefined}
						>
							{showDetails ? describe(details) : undefined}
						</AssessmentItem>
					);
				})}
			</Assessment>
		</StatusCard>,
	);
};
