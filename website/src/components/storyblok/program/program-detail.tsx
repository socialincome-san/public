import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { CampaignJournalTeaser } from '@/components/campaign/campaign-journal-teaser';
import { Community } from '@/components/community/community';
import { FaqSelectionContent } from '@/components/content-blocks/faq-selection-content';
import { resolveFaqItems } from '@/components/content-blocks/faq-selection.utils';
import { CountryFlag } from '@/components/country-flag';
import { DonationForm } from '@/components/donation-wizard/donation-form';
import { resolveProgramCountry } from '@/components/storyblok/country/resolve-country-name';
import type { ProgramDetailData } from '@/components/storyblok/program/load-program-detail-data';
import { ProgramAbout } from '@/components/storyblok/program/program-about';
import { ProgramCountry } from '@/components/storyblok/program/program-country';
import { ProgramDetailRelatedGrid } from '@/components/storyblok/program/program-detail-related-grid';
import { ProgramFinances } from '@/components/storyblok/program/program-finances';
import { ProgramPayoutsTotal } from '@/components/storyblok/program/program-payouts-total';
import { ProgramRecipients } from '@/components/storyblok/program/program-recipients';
import { ProgramSurveys } from '@/components/storyblok/program/program-surveys';
import { HeroHeader } from '@/components/storyblok/shared/hero-header';
import { buildRecipientStatusBreakdown } from '@/components/storyblok/shared/recipient-status-breakdown';
import { translateCountryName } from '@/lib/i18n/country-name';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { resultFail } from '@/lib/result';
import { isValidCountryCode } from '@/lib/types/country';
import type { CommunityPanelData } from '@/modules/community/community.types';
import { resolveProgramFinancesDisplayAmountsAction } from '@/modules/programs/program.actions';
import type { ProgramDashboardStats, ProgramFinancesDisplayAmounts } from '@/modules/programs/program.types';
import { getRecipientStatusBreakdownAction } from '@/modules/recipients/recipient.actions';
import { cn } from '@socialincome/design-system/cn';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';

const resolveFinancesDisplayAmounts = async (
	stats: ProgramDashboardStats,
	currency: WebsiteCurrency,
): Promise<ProgramFinancesDisplayAmounts> => {
	const result = await resolveProgramFinancesDisplayAmountsAction(stats, currency);

	return result.success
		? result.data
		: {
				currency: stats.payoutCurrency,
				paidOutSoFar: stats.paidOutSoFarProgramCurrency,
				totalProgramCosts: stats.totalProgramCostsProgramCurrency,
				availableCredits: stats.availableCreditsProgramCurrency,
			};
};

type Props = {
	programDetailData: ProgramDetailData;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	community: CommunityPanelData | null;
};

export const ProgramDetail = async ({ programDetailData, lang, currency, community }: Props) => {
	const programCountryIsoCode = programDetailData.programDetails?.countryIsoCode;
	const countryIsoCode =
		programCountryIsoCode && programCountryIsoCode !== '-' ? programCountryIsoCode : programDetailData.stats?.countryIsoCode;
	const recipientsCount =
		programDetailData.dashboardStats?.recipientsCount ??
		programDetailData.programDetails?.recipientsCount ??
		programDetailData.stats?.recipientsCount ??
		0;
	const completedSurveysCount =
		programDetailData.dashboardStats?.completedSurveysCount ?? programDetailData.programDetails?.completedSurveysCount ?? 0;

	const { dashboardStats, programId } = programDetailData;
	const [t, tFaq, tCountries, breadcrumbLinks, resolvedCountry, financesDisplayAmounts, statusBreakdownResult] =
		await Promise.all([
			getTranslations('website-common'),
			getTranslations('website-faq'),
			getTranslations('countries'),
			buildBreadcrumbLinks({
				fullSlug: programDetailData.fullSlug,
				currentLabel: programDetailData.title,
				lang,
				currency,
			}),
			resolveProgramCountry(countryIsoCode, lang, currency),
			dashboardStats ? resolveFinancesDisplayAmounts(dashboardStats, currency) : undefined,
			programDetailData.programId
				? getRecipientStatusBreakdownAction({ programId: programDetailData.programId })
				: Promise.resolve(resultFail('Missing program id.')),
		]);
	const statusBreakdown = buildRecipientStatusBreakdown(statusBreakdownResult, t);

	const faqItems = resolveFaqItems(programDetailData.faq ?? []);
	const countryStat =
		countryIsoCode && countryIsoCode !== '-'
			? {
					label: resolvedCountry?.name ?? translateCountryName(tCountries, countryIsoCode),
					href: resolvedCountry?.href,
					icon: isValidCountryCode(countryIsoCode) ? (
						<CountryFlag country={countryIsoCode} size="sm" decorative />
					) : undefined,
				}
			: undefined;

	const showFinances = financesDisplayAmounts !== undefined && !!programId;
	// At xl, without a country card below them, the key figures also fill the row of «About»
	const keyFiguresRow = showFinances && !resolvedCountry ? 'xl:row-[1/3]' : 'xl:row-start-1';
	const showDonationForm = !programDetailData.programDetails?.hideDonationForm;

	return (
		<>
			<HeroHeader
				showDonationForm={showDonationForm}
				showDonationsFormMobile={false}
				campaignId={programDetailData.campaignId}
				title={programDetailData.title}
				heroImage={programDetailData.heroImage}
				stats={[
					...(countryStat ? [countryStat] : []),
					...(programDetailData.stats
						? [
								{
									value: statusBreakdown.recipientsCount ?? programDetailData.stats.recipientsCount,
									breakdown: statusBreakdown.breakdown,
									label:
										(statusBreakdown.recipientsCount ?? programDetailData.stats.recipientsCount) === 1
											? t('programs-page.recipient-singular')
											: t('programs-page.recipient-plural'),
								},
							]
						: []),
					...(programDetailData.stats?.isConcluded ? [{ label: t('wallet.concluded') }] : []),
				]}
			/>
			<div className="flex flex-col gap-8 py-8">
				<Breadcrumb links={breadcrumbLinks} layout="section" aside={community ? <Community data={community} /> : null} />
				{showDonationForm ? (
					<div className="lg:hidden">
						<BlockWrapper marginTop="none" marginBottom="none">
							<DonationForm campaignId={programDetailData.campaignId} />
						</BlockWrapper>
					</div>
				) : null}
				<BlockWrapper marginTop="none" marginBottom="none">
					{/* Each card sits in a `grid` wrapper so it stretches to line up with its neighbours. Below lg the key
					    figures follow «About» directly; the country card moves above them only from lg. */}
					<div className="grid grid-cols-1 gap-7 lg:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr]">
						<div className="contents lg:flex lg:flex-col lg:gap-7 xl:contents">
							{showFinances ? (
								<div className="grid xl:col-start-1 xl:row-start-1">
									<ProgramFinances
										displayAmounts={financesDisplayAmounts}
										programId={programId}
										lang={lang}
										currency={currency}
									/>
								</div>
							) : null}
							<div
								className={cn(
									'grid lg:flex-1 xl:col-start-1',
									showFinances ? 'xl:row-start-2' : resolvedCountry ? 'xl:row-[1/3]' : 'xl:row-start-1',
								)}
							>
								<ProgramAbout
									programDetailData={programDetailData}
									lang={lang}
									currency={currency}
									resolvedCountry={resolvedCountry}
									financesDisplayAmounts={financesDisplayAmounts}
								/>
							</div>
						</div>
						<div className="contents lg:flex lg:flex-col lg:gap-7 xl:contents">
							<div className={cn('grid grid-cols-1 gap-7 sm:grid-cols-2 xl:contents', !resolvedCountry && 'lg:flex-1')}>
								<div
									className={cn(
										'grid',
										keyFiguresRow,
										completedSurveysCount > 0 ? 'xl:col-start-2' : 'sm:col-span-2 xl:col-[2/4]',
									)}
								>
									<ProgramRecipients count={recipientsCount} programId={programDetailData.programId} lang={lang} />
								</div>
								{completedSurveysCount > 0 ? (
									<div className={cn('grid xl:col-start-3', keyFiguresRow)}>
										<ProgramSurveys
											completedCount={completedSurveysCount}
											lang={lang}
											currency={currency}
											programId={programDetailData.programId}
										/>
									</div>
								) : null}
							</div>
							{resolvedCountry ? (
								<div className="grid lg:order-first lg:flex-1 xl:col-[2/4] xl:row-start-2">
									<ProgramCountry resolvedCountry={resolvedCountry} />
								</div>
							) : null}
						</div>
					</div>
				</BlockWrapper>
			</div>
			{(programDetailData.dashboardStats?.paidOutSoFarChf ?? 0) > 0 ? (
				<ProgramPayoutsTotal programDetailData={programDetailData} lang={lang} currency={currency} />
			) : null}
			<div className="flex flex-col gap-8 py-8">
				<CampaignJournalTeaser lang={lang} currency={currency} />
				<ProgramDetailRelatedGrid currentProgramFullSlug={programDetailData.fullSlug} lang={lang} currency={currency} />
				{faqItems.length > 0 && (
					<BlockWrapper marginTop="none" marginBottom="none">
						<FaqSelectionContent heading={tFaq('title')} items={faqItems} />
					</BlockWrapper>
				)}
			</div>
		</>
	);
};
