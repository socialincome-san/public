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
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { resultFail } from '@/lib/result';
import { getCountryNameFromIsoCode, isValidCountryCode } from '@/lib/types/country';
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

	const { dashboardStats } = programDetailData;
	const [t, tFaq, breadcrumbLinks, resolvedCountry, financesDisplayAmounts, statusBreakdownResult] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('website-faq'),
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
					label: resolvedCountry?.name ?? getCountryNameFromIsoCode(countryIsoCode),
					href: resolvedCountry?.href,
					icon: isValidCountryCode(countryIsoCode) ? (
						<CountryFlag country={countryIsoCode} size="sm" decorative />
					) : undefined,
				}
			: undefined;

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
					<div className="grid grid-cols-1 gap-7 lg:grid-cols-2">
						<div className="flex flex-col gap-7">
							{financesDisplayAmounts && programDetailData.programId ? (
								<ProgramFinances
									displayAmounts={financesDisplayAmounts}
									programId={programDetailData.programId}
									lang={lang}
									currency={currency}
								/>
							) : null}
							<ProgramAbout
								programDetailData={programDetailData}
								lang={lang}
								currency={currency}
								resolvedCountry={resolvedCountry}
								financesDisplayAmounts={financesDisplayAmounts}
							/>
						</div>
						<div className="flex flex-col gap-7">
							{resolvedCountry ? <ProgramCountry resolvedCountry={resolvedCountry} /> : null}
							<div className={cn('grid flex-1 grid-cols-1 gap-7', completedSurveysCount > 0 && 'sm:grid-cols-2')}>
								<ProgramRecipients count={recipientsCount} programId={programDetailData.programId} lang={lang} />
								{completedSurveysCount > 0 ? (
									<ProgramSurveys
										completedCount={completedSurveysCount}
										lang={lang}
										currency={currency}
										programId={programDetailData.programId}
									/>
								) : null}
							</div>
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
