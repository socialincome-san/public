import type { AnySearchParams } from '@/app/page-props';
import { getPersonContact } from '@/components/country-eligibility/country-eligibility-contact';
import { CountryFlag } from '@/components/country-flag';
import { CreateProgramButton } from '@/components/create-program-wizard/create-program-button';
import { getQueryValue } from '@/components/filters/filter-query';
import { MapBubble } from '@/components/storyblok/country/map-bubble';
import {
	getInteroperableWallets,
	getProviderCountryCodes,
	getProviderIconSrc,
	getProviderLogo,
	getProviderNeighbors,
	getProviderPayoutCountryCodes,
	isAfricanCountry,
	selectProviderCountry,
	type MobileMoneyProviderStory,
} from '@/components/storyblok/mobile-money-provider/mobile-money-provider.utils';
import { EntityAboutSection } from '@/components/storyblok/shared/entity-about-section';
import type { CountryCode } from '@/generated/prisma/enums';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsiteMobileMoneyProviderLink,
	createWebsiteMobileMoneyProvidersPath,
	getOptionCode,
	resolveStoryblokLink,
} from '@/lib/storyblok/storyblok-utils';
import { toCountryCode } from '@/lib/types/country';
import {
	getCountryProfilesAction,
	getMobileMoneyProvidersAction,
} from '@/modules/storyblok-content/storyblok-content.actions';
import { TextLink } from '@socialincome/design-system/actions/text-link/text-link';
import { AfricaMap } from '@socialincome/design-system/data-display/africa-map/africa-map';
import { Avatar, AvatarFallback, AvatarImage } from '@socialincome/design-system/data-display/avatar/avatar';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import { BreakdownList, BreakdownRow } from '@socialincome/design-system/data-display/breakdown-list/breakdown-list';
import { Card } from '@socialincome/design-system/data-display/card/card';
import { OrganizationCard } from '@socialincome/design-system/data-display/organization-card/organization-card';
import { PersonNote, PersonNoteLink } from '@socialincome/design-system/data-display/person-note/person-note';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { CtaBanner } from '@socialincome/design-system/layout/cta-banner/cta-banner';
import { LeadSection } from '@socialincome/design-system/layout/lead-section/lead-section';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import { SplitSection, SplitSectionCard } from '@socialincome/design-system/layout/split-section/split-section';
import { SpotlightHero } from '@socialincome/design-system/layout/spotlight-hero/spotlight-hero';
import { PersonNav } from '@socialincome/design-system/navigation/person-nav/person-nav';
import { TabNavigation } from '@socialincome/design-system/navigation/tab-navigation/tab-navigation';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';
import NextImage from 'next/image';
import NextLink from 'next/link';
import { Suspense } from 'react';

const COUNTRY_QUERY_KEY = 'country';
const COUNTRIES_SECTION_ID = 'countries';
const CONTACT_SECTION_ID = 'start-a-program';
// The person story of whoever answers questions about starting a program
const PROGRAM_CONTACT_SLUG = 'jessica-freeman';

type Props = {
	provider: MobileMoneyProviderStory;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// The country a visitor picked stays in the URL
	searchParams: Promise<AnySearchParams>;
	// What a country link has to keep: in the Storyblok editor its parameters, or picking a country ends the live preview
	preservedQuery?: PreservedQuery;
};

type PreservedQuery = Record<string, string | undefined>;

// The anchor keeps the countries in view: a link that only changes the query would scroll back to the top
const getCountryHref = (code: CountryCode, preservedQuery: PreservedQuery = {}) => {
	const params = new URLSearchParams(
		Object.entries(preservedQuery).flatMap(([key, value]) => (value ? [[key, value]] : [])),
	);
	params.set(COUNTRY_QUERY_KEY, code.toLowerCase());

	return `?${params.toString()}#${COUNTRIES_SECTION_ID}`;
};

type ProviderCountriesProps = {
	name: string;
	countryCodes: CountryCode[];
	payoutCountryCodes: CountryCode[];
	lang: WebsiteLanguage;
	searchParams: Props['searchParams'];
	preservedQuery?: PreservedQuery;
};

const ProviderCountries = async ({
	name,
	countryCodes,
	payoutCountryCodes,
	lang,
	searchParams,
	preservedQuery,
}: ProviderCountriesProps) => {
	const [t, tCountries, query, profilesResult] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('countries'),
		searchParams,
		getCountryProfilesAction(lang),
	]);
	const selectedCode = selectProviderCountry(countryCodes, payoutCountryCodes, getQueryValue(query, COUNTRY_QUERY_KEY));
	const profile =
		selectedCode && profilesResult.success
			? profilesResult.data.find(({ content }) => toCountryCode(getOptionCode(content.isoCode)) === selectedCode)
			: undefined;
	const selectedName = selectedCode ? tCountries(selectedCode) : undefined;
	const hasSeveralCountries = countryCodes.length > 1;

	return (
		<>
			{hasSeveralCountries ? (
				<BlockWrapper marginTop="none" marginBottom={selectedCode ? 'none' : 'lg'}>
					<div className="flex flex-col items-center gap-6">
						<p className="text-muted-foreground max-w-2xl text-center text-lg">
							{t('mobile-money-provider.countries.intro', { name, count: countryCodes.length })}
						</p>
						<TabNavigation
							variant="chips"
							label={t('mobile-money-provider.countries.nav-label', { name })}
							links={countryCodes.map((code) => ({
								href: getCountryHref(code, preservedQuery),
								label: tCountries(code),
								active: code === selectedCode,
								icon: <CountryFlag country={code} size="sm" decorative />,
							}))}
						/>
					</div>
				</BlockWrapper>
			) : null}
			{selectedCode && selectedName && profile ? (
				// The key restarts the map when another country is picked
				<EntityAboutSection
					key={selectedCode}
					isoCode={selectedCode}
					mapLabel={selectedName}
					aboutHeading={t('mobile-money-provider.countries.about', { country: selectedName })}
					description={profile.content.description}
				/>
			) : selectedCode && selectedName ? (
				// Without a country profile the map still shows where the service is
				<BlockWrapper>
					<div className="flex justify-center">
						<MapBubble key={selectedCode} isoCode={selectedCode} countryName={selectedName} />
					</div>
				</BlockWrapper>
			) : null}
		</>
	);
};

export const MobileMoneyProviderDetail = async ({ provider, lang, currency, searchParams, preservedQuery }: Props) => {
	const { content, uuid } = provider;
	const [t, tCountries, providersResult, contact] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('countries'),
		getMobileMoneyProvidersAction(lang),
		getPersonContact(PROGRAM_CONTACT_SLUG, lang, currency),
	]);
	const providers = providersResult.success ? providersResult.data : [];
	const neighbors = getProviderNeighbors(providers, uuid, lang);

	const name = content.title;
	const payoutCountryCodes = getProviderPayoutCountryCodes(content);
	// The payout countries first, then by name
	const countryCodes = getProviderCountryCodes(content).toSorted(
		(a, b) =>
			Number(payoutCountryCodes.includes(b)) - Number(payoutCountryCodes.includes(a)) ||
			tCountries(a).localeCompare(tCountries(b), lang),
	);
	const isActive = payoutCountryCodes.length > 0;
	const countryList = new Intl.ListFormat(lang, { type: 'conjunction' });
	const payoutCountryNames = countryList.format(payoutCountryCodes.map((code) => tCountries(code)));
	const headquartersCountryCode = toCountryCode(getOptionCode(content.headquartersCountry));
	const headquarters = [
		// Outside Africa the country says enough on a page about Africa
		headquartersCountryCode && !isAfricanCountry(headquartersCountryCode) ? undefined : content.headquartersCity?.trim(),
		headquartersCountryCode ? tCountries(headquartersCountryCode) : undefined,
	]
		.filter(Boolean)
		.join(', ');
	const operator = content.operator?.trim();
	const description = content.description?.trim();
	const websiteHref = content.url ? resolveStoryblokLink(content.url, lang, currency) : '#';
	const logo = getProviderLogo(content);
	const statistics = (content.statistics ?? []).filter(({ value, label }) => value?.trim() && label?.trim());
	const interoperableWallets = getInteroperableWallets(provider, providers, lang);

	const stats = [
		// A single country is already named in the heading below
		...(countryCodes.length > 1
			? [
					{
						value: String(countryCodes.length),
						label: t('mobile-money-provider.stats.countries', { count: countryCodes.length }),
						description: t('mobile-money-provider.stats.countries-description', { name }),
					},
				]
			: []),
		...(isActive
			? [
					{
						value: String(payoutCountryCodes.length),
						label: t('mobile-money-provider.stats.payout-countries', { count: payoutCountryCodes.length }),
						description: t('mobile-money-provider.stats.payout-countries-description', {
							name,
							countries: payoutCountryNames,
						}),
					},
				]
			: []),
	];

	const toNeighbor = (neighbor: MobileMoneyProviderStory, label: string) => {
		const neighborLogoSrc = getProviderIconSrc(neighbor.content);

		return {
			label,
			name: neighbor.content.title,
			shortName: neighbor.content.title,
			href: createWebsiteMobileMoneyProviderLink(neighbor.slug, lang, currency),
			visual: (
				<Avatar size="lg" shape="square" fit={neighborLogoSrc ? 'contain' : 'cover'}>
					{neighborLogoSrc ? <AvatarImage src={neighborLogoSrc} alt="" /> : null}
					<AvatarFallback>{neighbor.content.title.charAt(0)}</AvatarFallback>
				</Avatar>
			),
		};
	};

	return (
		<>
			<SpotlightHero
				eyebrow={{
					label: t(isActive ? 'mobile-money-provider.eyebrow-active' : 'mobile-money-provider.eyebrow'),
					status: isActive ? 'active' : undefined,
				}}
				title={name}
				titleVisual={
					logo?.filename ? (
						<div className="w-20 lg:w-24">
							<Card padding="sm" elevation="raised">
								<NextImage
									src={logo.filename}
									alt={logo.alt?.trim() ? logo.alt : t('mobile-money-provider.logo-alt', { name })}
									width={96}
									height={96}
									className="aspect-square w-full object-contain"
								/>
							</Card>
						</div>
					) : undefined
				}
				description={
					[operator && operator !== name ? operator : undefined, headquarters].filter(Boolean).join(' · ') || undefined
				}
				stats={stats}
				action={{ label: t('mobile-money-provider.action'), href: `#${CONTACT_SECTION_ID}` }}
				links={websiteHref !== '#' ? [{ label: t('mobile-money-provider.website', { name }), href: websiteHref }] : []}
				externalLinkLabel={t('mobile-money-provider.opens-in-new-tab')}
				visual={
					<div className="mx-auto w-full max-w-md">
						<AfricaMap
							label={t('mobile-money-provider.map-label', { name })}
							appearance="blue"
							highlightColor="yellow"
							countries={countryCodes.map((code) => ({
								code,
								name: tCountries(code),
								href: countryCodes.length > 1 ? getCountryHref(code, preservedQuery) : `#${COUNTRIES_SECTION_ID}`,
								detail: payoutCountryCodes.includes(code) ? t('mobile-money-provider.map-payout-detail') : undefined,
							}))}
						/>
					</div>
				}
				footer={
					neighbors ? (
						<PersonNav
							label={t('mobile-money-provider.nav.label')}
							previous={toNeighbor(neighbors.previous, t('mobile-money-provider.nav.previous'))}
							next={toNeighbor(neighbors.next, t('mobile-money-provider.nav.next'))}
							all={{
								label: t('mobile-money-provider.nav.all'),
								count: providers.length,
								href: createWebsiteMobileMoneyProvidersPath(lang, currency),
							}}
						/>
					) : undefined
				}
			/>

			{description ? (
				<BlockWrapper marginTop="lg" marginBottom="none" {...storyblokEditable(content)}>
					<LeadSection
						label={t('mobile-money-provider.about', { name })}
						footer={
							isActive ? (
								<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
									<p className="text-muted-foreground text-sm">{t('mobile-money-provider.payout-label', { name })}</p>
									{payoutCountryCodes.map((code) => (
										<NextLink
											key={code}
											href={countryCodes.length > 1 ? getCountryHref(code, preservedQuery) : `#${COUNTRIES_SECTION_ID}`}
										>
											<Badge variant="country" size="lg">
												<CountryFlag country={code} size="sm" decorative />
												{tCountries(code)}
											</Badge>
										</NextLink>
									))}
								</div>
							) : undefined
						}
					>
						{description}
					</LeadSection>
				</BlockWrapper>
			) : null}

			{countryCodes.length > 0 ? (
				<>
					<BlockWrapper marginTop="xl" marginBottom="sm" id={COUNTRIES_SECTION_ID}>
						<SectionHeading>
							{t.rich('mobile-money-provider.countries.title', {
								name,
								count: countryCodes.length,
								country: tCountries(countryCodes[0] ?? 'SL'),
								strong: (chunks) => <strong>{chunks}</strong>,
							})}
						</SectionHeading>
					</BlockWrapper>
					<Suspense fallback={<AppLoadingSkeleton message={t('mobile-money-provider.countries.loading')} />}>
						<ProviderCountries
							name={name}
							countryCodes={countryCodes}
							payoutCountryCodes={payoutCountryCodes}
							lang={lang}
							searchParams={searchParams}
							preservedQuery={preservedQuery}
						/>
					</Suspense>
				</>
			) : null}

			{interoperableWallets.length > 0 ? (
				<BlockWrapper marginTop="none" marginBottom={statistics.length > 0 ? 'none' : 'lg'}>
					<SplitSection
						eyebrow={t('mobile-money-provider.interoperability.eyebrow')}
						headline={t.rich('mobile-money-provider.interoperability.title', {
							name,
							strong: (chunks) => <strong>{chunks}</strong>,
						})}
						description={t('mobile-money-provider.interoperability.description', {
							name,
							countries: payoutCountryNames,
						})}
						contentAlign="headline"
					>
						<ul className="grid gap-4 lg:grid-cols-2">
							{interoperableWallets.map((wallet) => (
								<li key={wallet.provider.uuid}>
									<OrganizationCard
										title={wallet.provider.content.title}
										logoSrc={getProviderIconSrc(wallet.provider.content)}
										href={createWebsiteMobileMoneyProviderLink(wallet.provider.slug, lang, currency)}
										countries={wallet.countryCodes.map((code) => ({ code, name: tCountries(code) }))}
										countriesLabel={countryList.format(wallet.countryCodes.map((code) => tCountries(code)))}
									/>
								</li>
							))}
						</ul>
					</SplitSection>
				</BlockWrapper>
			) : null}

			{statistics.length > 0 ? (
				<BlockWrapper marginTop="none" marginBottom="lg">
					<SplitSection
						eyebrow={t('mobile-money-provider.statistics.eyebrow')}
						headline={t.rich('mobile-money-provider.statistics.title', {
							name,
							strong: (chunks) => <strong>{chunks}</strong>,
						})}
						description={t('mobile-money-provider.statistics.description')}
						contentAlign="headline"
					>
						<SplitSectionCard title={t('mobile-money-provider.statistics.card-title')}>
							<BreakdownList ariaLabel={t('mobile-money-provider.statistics.card-title')}>
								{statistics.map((statistic) => {
									const sourceHref = statistic.sourceUrl ? resolveStoryblokLink(statistic.sourceUrl, lang, currency) : '#';
									const source = [statistic.sourceName?.trim(), statistic.year?.trim()].filter(Boolean).join(', ');

									return (
										<BreakdownRow
											key={statistic._uid}
											label={statistic.label}
											value={statistic.value}
											figures="proportional"
											description={
												source && sourceHref !== '#' ? (
													<TextLink href={sourceHref} target="_blank" rel="noopener noreferrer" variant="inherit">
														{source}
													</TextLink>
												) : (
													source
												)
											}
										/>
									);
								})}
							</BreakdownList>
						</SplitSectionCard>
					</SplitSection>
				</BlockWrapper>
			) : null}

			<BlockWrapper marginTop="none" id={CONTACT_SECTION_ID}>
				<CtaBanner
					title={t('mobile-money-provider.cta.title')}
					description={t('mobile-money-provider.cta.description', { name })}
					action={
						<div className="flex flex-wrap items-center gap-x-8 gap-y-5">
							<CreateProgramButton label={t('mobile-money-provider.cta.action')} variant="secondary" />
							{contact ? (
								<PersonNote name={contact.name} imageSrc={contact.imageSrc} surface="dark">
									{t.rich('mobile-money-provider.cta.contact', {
										name: contact.name,
										link: (chunks) => <PersonNoteLink href={contact.href}>{chunks}</PersonNoteLink>,
									})}
								</PersonNote>
							) : null}
						</div>
					}
				/>
			</BlockWrapper>
		</>
	);
};
