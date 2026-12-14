import type { AnySearchParams } from '@/app/page-props';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { Community } from '@/components/community/community';
import { getSdgPath, toSdgGoals } from '@/components/sdg/sdg.utils';
import { StoryblokMarkdown } from '@/components/storyblok-markdown';
import { ProgramsOverviewSection } from '@/components/storyblok/program/programs-overview-section';
import type { Study } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { CommunityPanelData } from '@/modules/community/community.types';
import { getSurveyImpactFilterOptionsAction } from '@/modules/surveys/survey.actions';
import { AppLoadingSkeleton } from '@socialincome/design-system/feedback/app-loading-skeleton/app-loading-skeleton';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { PageIntro } from '@socialincome/design-system/layout/page-intro/page-intro';
import type { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { FocusSdgs } from './focus-sdgs';
import type { FocusStory } from './focus.types';
import { getFocusSlug, getFocusText, getFocusTitle } from './focus.utils';
import { ImpactMeasurementPreviewWrapper } from './impact-measurement-preview-wrapper';
import { StudyCard } from './study-card';

type Props = {
	focus: FocusStory;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams: Promise<AnySearchParams>;
	community: CommunityPanelData | null;
};

type StudyStory = ISbStoryData<Study>;

const isStudyStory = (study: StudyStory | string): study is StudyStory => {
	if (typeof study !== 'object' || study === null || !('content' in study)) {
		return false;
	}

	return study.content.component?.toLowerCase() === 'study';
};

const getImpactMeasurementFocusId = async (focus: FocusStory) => {
	const focusSlugs = new Set(
		[focus.content.portalSlug, getFocusSlug(focus), focus.slug]
			.map((slug) => slug?.trim())
			.filter((slug): slug is string => Boolean(slug)),
	);

	if (focusSlugs.size === 0) {
		return '';
	}

	const filterOptionsResult = await getSurveyImpactFilterOptionsAction();
	if (!filterOptionsResult.success) {
		return '';
	}

	return filterOptionsResult.data.focuses.find((option) => focusSlugs.has(option.label.trim()))?.value ?? '';
};

export const FocusDetail = async ({ focus, lang, currency, searchParams, community }: Props) => {
	const title = getFocusTitle(focus.content);
	const text = getFocusText(focus.content);
	const focusPortalSlug = focus.content.portalSlug?.trim() ?? '';
	const { impactMeasurementTeaserButtonLabel, impactMeasurementTeaserText, impactMeasurementTitle, studiesTitle, studies } =
		focus.content;
	const studyStories = studies?.filter(isStudyStory) ?? [];
	const hasStudiesSection = Boolean(studiesTitle) || studyStories.length > 0;
	const hasImpactMeasurementSection = Boolean(impactMeasurementTitle);
	const hasSecondarySections = hasStudiesSection || hasImpactMeasurementSection;
	const [t, breadcrumbLinks, impactMeasurementFocusId] = await Promise.all([
		getTranslations('website-common'),
		buildBreadcrumbLinks({
			fullSlug: focus.full_slug,
			currentLabel: title,
			lang,
			currency,
		}),
		hasImpactMeasurementSection ? getImpactMeasurementFocusId(focus) : '',
	]);

	return (
		<div className="py-8 pb-16">
			<Breadcrumb links={breadcrumbLinks} layout="section" aside={community ? <Community data={community} /> : null} />
			<BlockWrapper marginTop="none" marginBottom="none">
				<div className="pt-8">
					<PageIntro
						title={title}
						description={text}
						actions={
							toSdgGoals(focus.content.sdgs).length > 0 ? (
								<FocusSdgs
									values={focus.content.sdgs}
									label={t('focuses-page.sdgs')}
									layout="row"
									getHref={(goal) => getSdgPath(lang, currency, goal)}
								/>
							) : undefined
						}
					/>

					<section className="mt-8 flex flex-col gap-6">
						<Suspense fallback={<AppLoadingSkeleton />}>
							<ProgramsOverviewSection
								lang={lang}
								currency={currency}
								searchParams={searchParams}
								fixedFocusSlug={focusPortalSlug}
							/>
						</Suspense>
					</section>

					{hasSecondarySections && (
						<div className="mt-12 flex flex-col gap-12 md:mt-24 md:gap-24 lg:mt-32 lg:gap-32">
							{hasStudiesSection && (
								<section className="flex flex-col gap-10">
									{studiesTitle && (
										<h2 className="text-foreground text-3xl leading-tight font-normal">
											<StoryblokMarkdown>{studiesTitle}</StoryblokMarkdown>
										</h2>
									)}
									{studyStories.length > 0 && (
										<div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
											{studyStories.map((study) => (
												<StudyCard key={study.uuid} study={study} lang={lang} currency={currency} />
											))}
										</div>
									)}
								</section>
							)}
							{hasImpactMeasurementSection && (
								<section className="flex flex-col gap-10">
									{impactMeasurementTitle && (
										<h2 className="text-foreground text-3xl leading-tight font-normal">
											<StoryblokMarkdown>{impactMeasurementTitle}</StoryblokMarkdown>
										</h2>
									)}
									{impactMeasurementFocusId && (
										<ImpactMeasurementPreviewWrapper
											focusId={impactMeasurementFocusId}
											lang={lang}
											currency={currency}
											teaserText={impactMeasurementTeaserText}
											teaserButtonLabel={impactMeasurementTeaserButtonLabel}
										/>
									)}
								</section>
							)}
						</div>
					)}
				</div>
			</BlockWrapper>
		</div>
	);
};
