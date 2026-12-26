import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { Community } from '@/components/community/community';
import { LocalPartnerGridBlock } from '@/components/content-blocks/local-partner-grid';
import { LocalPartnersTeaserRowContent } from '@/components/content-blocks/local-partners-teaser-row';
import { DonationForm } from '@/components/donation-wizard/donation-form';
import { CountryOfficeSection } from '@/components/storyblok/shared/country-office-section';
import { HeroHeader } from '@/components/storyblok/shared/hero-header';
import { buildRecipientStatusBreakdown } from '@/components/storyblok/shared/recipient-status-breakdown';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { CommunityPanelData } from '@/modules/community/community.types';
import { type CountryPageStats } from '@/modules/countries/country.types';
import { getRecipientStatusBreakdownAction } from '@/modules/recipients/recipient.actions';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { CountryMap } from './country-map';
import { CountryPayoutsTotal } from './country-payouts-total';
import { getCountryProgramStatusBreakdown } from './country-program-status-breakdown';
import { CountryPrograms } from './country-programs';
import { CountryStatistics } from './country-statistics';
import { CountryStatisticsSkeleton } from './country-statistics-skeleton';
import type { CountryStory } from './country.types';
import { getCountryIsoCode, getCountryLocalPartners, getCountryTitle } from './country.utils';

type Props = {
	country: CountryStory;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	/** `null` when the counts could not be loaded */
	pageStats: CountryPageStats | null;
	community: CommunityPanelData | null;
};

export const CountryDetail = async ({ country, lang, currency, pageStats, community }: Props) => {
	const isoCode = getCountryIsoCode(country.content);
	const countryTitle = getCountryTitle(country.content);
	const localPartners = getCountryLocalPartners(country.content);
	const localPartnerGrid = country.content.localPartnerGrid?.[0];
	const [t, breadcrumbLinks, statusBreakdownResult] = await Promise.all([
		getTranslations('website-common'),
		buildBreadcrumbLinks({
			fullSlug: country.full_slug,
			currentLabel: countryTitle,
			lang,
			currency,
		}),
		getRecipientStatusBreakdownAction({ countryIsoCode: isoCode }),
	]);
	const statusBreakdown = buildRecipientStatusBreakdown(statusBreakdownResult, t);
	const recipientsTotal = statusBreakdown.recipientsCount ?? pageStats?.recipientsCount;
	const { programsCount, breakdown: programsBreakdown } = await getCountryProgramStatusBreakdown(isoCode, lang, t);

	return (
		<>
			<HeroHeader
				title={countryTitle}
				heroImage={country.content.heroImage}
				showDonationsFormMobile={false}
				titleIcon={isoCode === '-' ? undefined : `/assets/flags/${isoCode.toLowerCase()}.svg`}
				titleIconAlt={isoCode === '-' ? undefined : `${isoCode} flag`}
				// A count that failed to load is left out: a zero would read as a country without programs or people
				stats={[
					...(programsCount !== undefined
						? [
								{
									value: programsCount,
									label: programsCount === 1 ? t('countries-page.program-singular') : t('countries-page.program-plural'),
									breakdown: programsBreakdown,
								},
							]
						: []),
					...(recipientsTotal !== undefined
						? [
								{
									value: recipientsTotal,
									label:
										recipientsTotal === 1 ? t('countries-page.recipient-singular') : t('countries-page.recipient-plural'),
									breakdown: statusBreakdown.breakdown,
								},
							]
						: []),
					...(pageStats
						? [
								{
									value: pageStats.candidatesCount,
									label:
										pageStats.candidatesCount === 1
											? t('countries-page.candidate-singular')
											: t('countries-page.candidate-plural'),
								},
							]
						: []),
				]}
			/>

			<Breadcrumb links={breadcrumbLinks} aside={community ? <Community data={community} /> : null} />
			<div className="lg:hidden">
				<BlockWrapper marginTop="none" marginBottom="none">
					<DonationForm />
				</BlockWrapper>
			</div>
			<CountryMap country={country} />
			<CountryOfficeSection
				isoCode={isoCode}
				title={country.content.countryOfficeTitle}
				heading={countryTitle}
				description={country.content.countryOfficeDescription}
				lang={lang}
			/>
			<CountryPayoutsTotal country={country} lang={lang} currency={currency} />
			{isoCode !== '-' && (
				<Suspense fallback={<CountryStatisticsSkeleton />}>
					<CountryStatistics countryIsoCode={isoCode} countryName={countryTitle} lang={lang} />
				</Suspense>
			)}
			<CountryPrograms country={country} lang={lang} currency={currency} />
			{localPartnerGrid ? (
				<LocalPartnerGridBlock blok={localPartnerGrid} lang={lang} currency={currency} />
			) : (
				localPartners.length > 0 && (
					<LocalPartnersTeaserRowContent localPartners={localPartners} lang={lang} currency={currency} />
				)
			)}
		</>
	);
};
