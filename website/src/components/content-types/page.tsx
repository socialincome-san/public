import type { AnySearchParams } from '@/app/page-props';
import { AfricaMapBlock } from '@/components/content-blocks/africa-map';
import { blockMargins } from '@/components/content-blocks/block-margins';
import { CampaignGridBlock } from '@/components/content-blocks/campaign-grid';
import { CircleGridBlock } from '@/components/content-blocks/circle-grid';
import { CountryEligibilityBlock, type CountryEligibilityBlok } from '@/components/content-blocks/country-eligibility';
import { CountryOfficeBlock } from '@/components/content-blocks/country-office';
import { CountryReadinessBlock, type CountryReadinessBlok } from '@/components/content-blocks/country-readiness';
import { CtaBannerBlock } from '@/components/content-blocks/cta-banner';
import { DonationCalculatorBlock } from '@/components/content-blocks/donation-calculator';
import { DonationGlobeBlock } from '@/components/content-blocks/donation-globe-block';
import { DonationsTotalBlockServer } from '@/components/content-blocks/donations-total-server';
import { DownloadsBlock } from '@/components/content-blocks/downloads';
import { EventBlock, type EventBlok } from '@/components/content-blocks/event';
import { EventListBlock, type EventListBlok } from '@/components/content-blocks/event-list';
import { ExplainerVideoHeaderBlock } from '@/components/content-blocks/explainer-video-header';
import { FaqSelectionBlock } from '@/components/content-blocks/faq-selection';
import { GalleryBlock } from '@/components/content-blocks/gallery';
import { HeroVideoBlockServer } from '@/components/content-blocks/hero-video-server';
import { IframeEmbedBlock } from '@/components/content-blocks/iframe-embed';
import { ImageGeneratorGalleryBlock } from '@/components/content-blocks/image-generator-gallery';
import { ImageTextBlock } from '@/components/content-blocks/image-text';
import { ImpactMeasurementBlock } from '@/components/content-blocks/impact-measurement';
import { InflowsBlock } from '@/components/content-blocks/inflows-block';
import { JournalArticleListBlock, type JournalArticleListBlok } from '@/components/content-blocks/journal-article-list';
import {
	JournalArticleTypeFilterBlock,
	type JournalArticleTypeFilterBlok,
} from '@/components/content-blocks/journal-article-type-filter';
import { JournalTeasersBlock } from '@/components/content-blocks/journal-teasers';
import { LinkCardsBlock } from '@/components/content-blocks/link-cards';
import { LocalPartnerGridBlock } from '@/components/content-blocks/local-partner-grid';
import { LottieBlock } from '@/components/content-blocks/lottie';
import { ModalCardsBlock } from '@/components/content-blocks/modal-cards';
import { OpenSourceContributorsBlock } from '@/components/content-blocks/open-source-contributors';
import { OpenSourceIssuesBlock } from '@/components/content-blocks/open-source-issues';
import { OpenSourceStatsBlock } from '@/components/content-blocks/open-source-stats';
import { OutflowsBlock } from '@/components/content-blocks/outflows-block';
import { PageIntroBlock } from '@/components/content-blocks/page-intro';
import { PartnershipsCardBlock } from '@/components/content-blocks/partnerships-card';
import { PartnershipsCarouselBlock } from '@/components/content-blocks/partnerships-carousel';
import { PeoplePillBlock } from '@/components/content-blocks/people-pill';
import { PersonGridBlock } from '@/components/content-blocks/person-grid';
import { ProgramGridBlock } from '@/components/content-blocks/program-grid';
import { ProjectGridBlock } from '@/components/content-blocks/project-grid';
import { ReservesBlock } from '@/components/content-blocks/reserves-block';
import { RichtextButtonHeaderBlock } from '@/components/content-blocks/richtext-button-header';
import { RunwayMonthGridBlock } from '@/components/content-blocks/runway-month-grid-block';
import { SelectionFunnelBlock } from '@/components/content-blocks/selection-funnel';
import { SpacerBlock } from '@/components/content-blocks/spacer';
import { TabNavigationBlock } from '@/components/content-blocks/tab-navigation';
import { TaskCardsBlock } from '@/components/content-blocks/task-cards';
import { TeamGridBlock } from '@/components/content-blocks/team-grid';
import { TestimonialCarouselBlock } from '@/components/content-blocks/testimonial-carousel';
import { TestimonialBlock } from '@/components/content-blocks/testimonial-entry';
import { TextBlock } from '@/components/content-blocks/text';
import { ThreeColumnTextBlock } from '@/components/content-blocks/three-column-text';
import { TimelineBlock } from '@/components/content-blocks/timeline';
import { TransparencyCountriesBlock } from '@/components/content-blocks/transparency-countries-block';
import { TransparencySummaryBlock } from '@/components/content-blocks/transparency-summary-block';
import { TwoColumnBlock } from '@/components/content-blocks/two-column';
import { TwoColumnTextBlock } from '@/components/content-blocks/two-column-text';
import { UniversityGridBlock } from '@/components/content-blocks/university-grid';
import { VideoCarouselBlock } from '@/components/content-blocks/video-carousel';
import { VideoTextBlock } from '@/components/content-blocks/video-text';
import { VolunteerOpportunityGridBlock } from '@/components/content-blocks/volunteer-opportunity-grid';
import { NewsletterSignup } from '@/components/newsletter/newsletter-signup';
import { TableBlock } from '@/components/storyblok/journal/rich-text/table';
import type { Page, TwoColumn } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { Fragment, type ReactNode } from 'react';

// The hand-written bloks join the generated union the next time the Storyblok types are regenerated
export type PageBlock =
	| Page['content'][number]
	| CountryEligibilityBlok
	| CountryReadinessBlok
	| EventBlok
	| EventListBlok
	| JournalArticleListBlok
	| JournalArticleTypeFilterBlok;
type NestedPageBlock = TwoColumn['leftColumn'][number];

type PageContentTypeProps = {
	blok: Page;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams?: Promise<AnySearchParams>;
	afterHero?: ReactNode;
} & StoryContext;

// For blocks that depend on where they are shown
type StoryContext = {
	storyUuid: string;
	// Set on the page of a circle, e.g. "operation"
	circleSlug?: string;
};

const renderPageBlock = (
	block: PageBlock | NestedPageBlock,
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
	{ storyUuid, circleSlug }: StoryContext,
	searchParams?: Promise<AnySearchParams>,
): ReactNode => {
	switch (block.component) {
		case 'africaMap':
			return <AfricaMapBlock blok={block} lang={lang} currency={currency} />;
		case 'galleryBlock':
			return <GalleryBlock blok={block} lang={lang} />;
		case 'campaignGrid':
			return <CampaignGridBlock blok={block} lang={lang} currency={currency} />;
		case 'circleGrid':
			return <CircleGridBlock blok={block} lang={lang} currency={currency} />;
		case 'projectGrid':
			return <ProjectGridBlock blok={block} lang={lang} />;
		case 'countryEligibility':
			return <CountryEligibilityBlock blok={block} lang={lang} currency={currency} />;
		case 'countryOffice':
			return <CountryOfficeBlock blok={block} lang={lang} />;
		case 'countryReadiness':
			return <CountryReadinessBlock blok={block} lang={lang} currency={currency} />;
		case 'ctaBanner':
			return <CtaBannerBlock blok={block} lang={lang} currency={currency} />;
		case 'donationCalculator':
			return <DonationCalculatorBlock blok={block} />;
		case 'donationGlobe':
			return <DonationGlobeBlock blok={block} lang={lang} />;
		case 'donationsTotal':
			return <DonationsTotalBlockServer blok={block} lang={lang} currency={currency} />;
		case 'downloads':
			return <DownloadsBlock blok={block} lang={lang} currency={currency} searchParams={searchParams} />;
		case 'eventBlock':
			return <EventBlock blok={block} lang={lang} currency={currency} />;
		case 'eventList':
			return <EventListBlock blok={block} lang={lang} currency={currency} />;
		case 'explainerVideoHeader':
			return <ExplainerVideoHeaderBlock blok={block} lang={lang} currency={currency} />;
		case 'faqSelection':
			return <FaqSelectionBlock blok={block} lang={lang} currency={currency} />;
		case 'heroVideo':
			return <HeroVideoBlockServer blok={block} lang={lang} currency={currency} />;
		case 'iframeEmbed':
			return (
				<BlockWrapper {...blockMargins(block)}>
					<IframeEmbedBlock blok={block} />
				</BlockWrapper>
			);
		case 'imageText':
			return <ImageTextBlock blok={block} />;
		case 'imageGeneratorGallery':
			return <ImageGeneratorGalleryBlock blok={block} lang={lang} />;
		case 'impactMeasurement':
			return <ImpactMeasurementBlock blok={block} lang={lang} searchParams={searchParams} />;
		case 'inflows':
			return <InflowsBlock blok={block} lang={lang} currency={currency} />;
		case 'journalArticleList':
			return <JournalArticleListBlock blok={block} lang={lang} currency={currency} searchParams={searchParams} />;
		case 'journalArticleTypeFilter':
			return <JournalArticleTypeFilterBlock blok={block} lang={lang} currency={currency} searchParams={searchParams} />;
		case 'journalTeasers':
			return <JournalTeasersBlock blok={block} lang={lang} currency={currency} />;
		case 'linkCards':
			return <LinkCardsBlock blok={block} lang={lang} currency={currency} />;
		case 'lottie':
			return <LottieBlock blok={block} />;
		case 'modalCards':
			return <ModalCardsBlock blok={block} />;
		case 'newsletterForm':
			return <NewsletterSignup lang={lang} />;
		case 'openSource':
			return null;
		case 'openSourceStats':
			return <OpenSourceStatsBlock blok={block} lang={lang} />;
		case 'openSourceContributors':
			return <OpenSourceContributorsBlock blok={block} />;
		case 'openSourceIssues':
			return <OpenSourceIssuesBlock blok={block} lang={lang} currency={currency} />;
		case 'outflows':
			return <OutflowsBlock blok={block} lang={lang} currency={currency} />;
		case 'pageIntro':
			return <PageIntroBlock blok={block} lang={lang} currency={currency} />;
		case 'partnershipsCarousel':
			return <PartnershipsCarouselBlock blok={block} />;
		case 'partnershipsCard':
			return <PartnershipsCardBlock blok={block} />;
		case 'peoplePill':
			return <PeoplePillBlock blok={block} lang={lang} currency={currency} circleSlug={circleSlug} />;
		case 'personGrid':
			return <PersonGridBlock blok={block} lang={lang} currency={currency} />;
		case 'localPartnerGrid':
			return <LocalPartnerGridBlock blok={block} lang={lang} currency={currency} />;
		case 'programGrid':
			return <ProgramGridBlock blok={block} lang={lang} currency={currency} searchParams={searchParams} />;
		case 'reservesBlock':
			return <ReservesBlock blok={block} lang={lang} currency={currency} />;
		case 'richtextButtonHeader':
			return <RichtextButtonHeaderBlock blok={block} lang={lang} currency={currency} />;
		case 'spacer':
			return <SpacerBlock blok={block} />;
		case 'table':
			if (!block.table?.tbody?.length) {
				return null;
			}

			return (
				<BlockWrapper {...blockMargins(block)} {...storyblokEditable(block)}>
					{/* The wide layout breaks out of the article's narrow text column; on pages it would shrink the table */}
					<TableBlock {...block} layout="" />
				</BlockWrapper>
			);
		case 'tabNavigation':
			return <TabNavigationBlock blok={block} lang={lang} currency={currency} storyUuid={storyUuid} />;
		case 'taskCards':
			return <TaskCardsBlock blok={block} />;
		case 'teamGrid':
			return <TeamGridBlock blok={block} lang={lang} />;
		case 'testimonial':
			return <TestimonialBlock blok={block} />;
		case 'testimonialCarousel':
			return <TestimonialCarouselBlock blok={block} />;
		case 'text':
			return <TextBlock blok={block} />;
		case 'threeColumnText':
			return <ThreeColumnTextBlock blok={block} />;
		case 'timeline':
			return <TimelineBlock blok={block} lang={lang} currency={currency} />;
		case 'transparencyCountries':
			return <TransparencyCountriesBlock blok={block} lang={lang} currency={currency} />;
		case 'transparencySummary':
			return <TransparencySummaryBlock blok={block} lang={lang} currency={currency} />;
		case 'twoColumn': {
			const renderColumn = (column: typeof block.leftColumn) =>
				column.length > 0
					? column.map((columnBlock) => (
							<Fragment key={columnBlock._uid}>
								{renderPageBlock(columnBlock, lang, currency, { storyUuid, circleSlug }, searchParams)}
							</Fragment>
						))
					: undefined;

			return (
				<TwoColumnBlock
					blok={block}
					leftColumn={renderColumn(block.leftColumn)}
					rightColumn={renderColumn(block.rightColumn)}
				/>
			);
		}
		case 'twoColumnText':
			return <TwoColumnTextBlock blok={block} />;
		case 'universityGrid':
			return <UniversityGridBlock blok={block} lang={lang} currency={currency} searchParams={searchParams} />;
		case 'videoCarousel':
			return <VideoCarouselBlock blok={block} />;
		case 'videoText':
			return <VideoTextBlock blok={block} />;
		case 'volunteerOpportunityGrid':
			return <VolunteerOpportunityGridBlock blok={block} lang={lang} currency={currency} />;
		case 'selectionFunnel':
			return <SelectionFunnelBlock blok={block} lang={lang} currency={currency} />;
		case 'runwayMonthGrid':
			return <RunwayMonthGridBlock blok={block} lang={lang} />;
		default:
			block satisfies never;

			return null;
	}
};

type PageBlocksProps = {
	blocks: PageBlock[];
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams?: Promise<AnySearchParams>;
} & StoryContext;

export const PageBlocks = ({ blocks, lang, currency, storyUuid, circleSlug, searchParams }: PageBlocksProps) =>
	blocks.map((block) => (
		<Fragment key={block._uid}>{renderPageBlock(block, lang, currency, { storyUuid, circleSlug }, searchParams)}</Fragment>
	));

export default function PageContentType({
	blok,
	lang,
	currency,
	searchParams,
	afterHero,
	storyUuid,
	circleSlug,
}: PageContentTypeProps) {
	const blocks = blok.content ?? [];
	const heroCount = blocks[0]?.component === 'heroVideo' ? 1 : 0;

	return (
		<>
			<PageBlocks
				blocks={blocks.slice(0, heroCount)}
				lang={lang}
				currency={currency}
				storyUuid={storyUuid}
				circleSlug={circleSlug}
				searchParams={searchParams}
			/>
			{afterHero}
			<PageBlocks
				blocks={blocks.slice(heroCount)}
				lang={lang}
				currency={currency}
				storyUuid={storyUuid}
				circleSlug={circleSlug}
				searchParams={searchParams}
			/>
		</>
	);
}
