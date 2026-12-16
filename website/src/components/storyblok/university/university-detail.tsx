import { FaqSelectionContent } from '@/components/content-blocks/faq-selection-content';
import { resolveFaqItems } from '@/components/content-blocks/faq-selection.utils';
import { PersonGridBlock } from '@/components/content-blocks/person-grid';
import { VolunteerOpenings } from '@/components/content-blocks/volunteer-opportunity-grid';
import { CountryStatistics } from '@/components/storyblok/country/country-statistics';
import { CountryStatisticsSkeleton } from '@/components/storyblok/country/country-statistics-skeleton';
import { MapBubble } from '@/components/storyblok/country/map-bubble';
import {
	getUniversityCoordinates,
	getUniversityFoundedYear,
	getUniversityNeighbors,
	getUniversityNobelPrizes,
	getUniversityShortName,
	hasUniversityPage,
	splitUniversityDescription,
	type UniversityStory,
} from '@/components/storyblok/university/university.utils';
import type { Faq } from '@/generated/storyblok/types/109655/storyblok-components';
import { getWebsiteBasePath, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsiteUniversitiesPath,
	createWebsiteUniversityLink,
	getOptionCode,
	groupVolunteersByUniversity,
	resolveStoryblokLink,
} from '@/lib/storyblok/storyblok-utils';
import { toCountryCode } from '@/lib/types/country';
import { getAllPersonsAction, getUniversitiesAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { Button } from '@socialincome/design-system/actions/button/button';
import { Avatar, AvatarFallback, AvatarImage } from '@socialincome/design-system/data-display/avatar/avatar';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { CtaBanner } from '@socialincome/design-system/layout/cta-banner/cta-banner';
import { LeadSection } from '@socialincome/design-system/layout/lead-section/lead-section';
import { SpotlightHero } from '@socialincome/design-system/layout/spotlight-hero/spotlight-hero';
import { PersonNav } from '@socialincome/design-system/navigation/person-nav/person-nav';
import type { ISbStoryData } from '@storyblok/js';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';
import NextLink from 'next/link';
import { Suspense } from 'react';

// Where Social Income pays out; every university is compared with it
const PROGRAM_COUNTRY_CODE = 'SL';
const VOLUNTEERING_PATH = 'volunteering';
const VOLUNTEER_SECTION_ID = 'volunteer';

type Props = {
	university: UniversityStory;
	faqs: ISbStoryData<Faq>[];
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const UniversityDetail = async ({ university, faqs, lang, currency }: Props) => {
	const { content, uuid } = university;
	const [t, tCountries, universitiesResult, personsResult] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('countries'),
		getUniversitiesAction(lang),
		getAllPersonsAction(lang),
	]);
	const universities = universitiesResult.success ? universitiesResult.data : [];
	const volunteersByUniversity = groupVolunteersByUniversity(personsResult.success ? personsResult.data : []);
	const volunteers = volunteersByUniversity[uuid] ?? [];
	// As many as the overview lists: those with at least one volunteer
	const overviewCount = universities.filter((item) => (volunteersByUniversity[item.uuid] ?? []).length > 0).length;
	const neighbors = getUniversityNeighbors(universities.filter(hasUniversityPage), uuid, lang);

	const name = content.name;
	const shortName = getUniversityShortName(content);
	const countryCode = toCountryCode(getOptionCode(content.country));
	const countryName = countryCode ? tCountries(countryCode) : undefined;
	const location = [content.city?.trim(), countryName].filter(Boolean).join(', ');
	const coordinates = getUniversityCoordinates(content);
	const foundedYear = getUniversityFoundedYear(content);
	const nobelPrizes = getUniversityNobelPrizes(content);
	const faqItems = resolveFaqItems(faqs);
	const description = splitUniversityDescription(content.description ?? '', lang);
	const websiteHref = content.url ? resolveStoryblokLink(content.url, lang, currency) : null;
	const volunteeringHref = `${getWebsiteBasePath(lang, currency)}/${VOLUNTEERING_PATH}`;

	const stats = [
		...(foundedYear ? [{ value: String(foundedYear), label: t('university-page.stats.founded') }] : []),
		...(volunteers.length > 0
			? [
					{
						value: String(volunteers.length),
						label: t('university-page.stats.volunteers', { count: volunteers.length }),
						description: t('university-page.stats.volunteers-description', { name: shortName }),
					},
				]
			: []),
		...(nobelPrizes
			? [
					{
						value: String(nobelPrizes),
						label: t('university-page.stats.nobel', { count: nobelPrizes }),
						description: t('university-page.stats.nobel-description', { name }),
					},
				]
			: []),
	];

	const toNeighbor = (neighbor: UniversityStory, label: string) => ({
		label,
		name: neighbor.content.name,
		shortName: getUniversityShortName(neighbor.content),
		href: createWebsiteUniversityLink(neighbor.slug, lang, currency),
		visual: (
			<Avatar size="lg" fit="contain">
				{neighbor.content.logoIcon?.filename ? <AvatarImage src={neighbor.content.logoIcon.filename} alt="" /> : null}
				<AvatarFallback>{neighbor.content.name.charAt(0)}</AvatarFallback>
			</Avatar>
		),
	});

	return (
		<>
			<SpotlightHero
				eyebrow={{ label: t('university-page.eyebrow') }}
				title={name}
				description={location || undefined}
				stats={stats}
				action={{ label: t('university-page.action'), href: `#${VOLUNTEER_SECTION_ID}` }}
				links={websiteHref ? [{ label: t('university-page.website', { name: shortName }), href: websiteHref }] : []}
				externalLinkLabel={t('university-page.opens-in-new-tab')}
				visual={
					countryCode && countryName ? (
						<div className="mx-auto w-full max-w-sm">
							<MapBubble
								isoCode={countryCode}
								countryName={countryName}
								marker={
									coordinates ? { ...coordinates, label: t('university-page.map-label', { name, location }) } : undefined
								}
							/>
						</div>
					) : null
				}
				footer={
					neighbors ? (
						<PersonNav
							label={t('university-page.nav.label')}
							previous={toNeighbor(neighbors.previous, t('university-page.nav.previous'))}
							next={toNeighbor(neighbors.next, t('university-page.nav.next'))}
							all={{
								label: t('university-page.nav.all'),
								count: overviewCount,
								href: createWebsiteUniversitiesPath(lang, currency),
							}}
						/>
					) : undefined
				}
			/>

			<BlockWrapper marginTop="lg" marginBottom="none" {...storyblokEditable(content)}>
				<LeadSection label={t('university-page.about')} body={description.body || undefined}>
					{description.lead}
				</LeadSection>
			</BlockWrapper>

			<PersonGridBlock
				heading={t.rich('university-page.people-title', {
					name: shortName,
					strong: (chunks) => <strong>{chunks}</strong>,
				})}
				blok={{
					component: 'personGrid',
					_uid: `university-volunteers-${uuid}`,
					universityFilter: [uuid],
					displayAsCarousel: true,
					linkToPersonPage: true,
					showVolunteerDuration: true,
					marginTop: 'lg',
					marginBottom: 'none',
				}}
				lang={lang}
				currency={currency}
			/>

			<BlockWrapper marginTop="lg" marginBottom="none">
				<LeadSection
					label={t('university-page.ambition.label')}
					labelDescription={t('university-page.ambition.description')}
					body={t('university-page.ambition.body', { name: shortName })}
				>
					{t('university-page.ambition.lead')}
				</LeadSection>
			</BlockWrapper>

			{countryCode && countryName && countryCode !== PROGRAM_COUNTRY_CODE ? (
				<Suspense fallback={<CountryStatisticsSkeleton />}>
					<CountryStatistics
						countryIsoCode={countryCode}
						countryName={countryName}
						comparisonCountryCode={PROGRAM_COUNTRY_CODE}
						title={t('university-page.comparison-title', { name: shortName })}
						lang={lang}
					/>
				</Suspense>
			) : null}

			<BlockWrapper marginTop="none" id={VOLUNTEER_SECTION_ID}>
				<div className="flex flex-col gap-16">
					<CtaBanner
						title={t('university-page.cta.title')}
						description={t('university-page.cta.description')}
						action={
							<Button asChild variant="secondary">
								<NextLink href={volunteeringHref}>{t('university-page.cta.action')}</NextLink>
							</Button>
						}
					/>
					<VolunteerOpenings title={t('university-page.openings-title')} hideWhenEmpty lang={lang} currency={currency} />
				</div>
			</BlockWrapper>

			{faqItems.length > 0 ? (
				<BlockWrapper marginTop="none">
					<FaqSelectionContent heading={t('university-page.faq-title')} items={faqItems} />
				</BlockWrapper>
			) : null}
		</>
	);
};
