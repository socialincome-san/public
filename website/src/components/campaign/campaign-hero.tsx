import { buildCampaignFundraisingPillLabels } from '@/components/campaign/build-campaign-fundraising-pill-labels';
import { CampaignDonationFormServer } from '@/components/campaign/campaign-donation/campaign-donation-form-server';
import { CampaignFundraisingPills } from '@/components/campaign/campaign-fundraising-pills';
import { getCampaignDaysRemaining } from '@/components/campaign/get-campaign-days-remaining';
import type { HeroHeaderImage } from '@/components/storyblok/shared/hero-header';
import { getSafeNumberFormatLocale, type WebsiteLanguage } from '@/lib/i18n/utils';
import {
	formatStoryblokResizeUrl,
	getScaledAssetDimensions,
	getStoryblokImageObjectPosition,
} from '@/lib/storyblok/storyblok-utils';
import { formatNumberLocale } from '@/lib/utils/string-utils';
import type { CampaignPage } from '@/modules/campaigns/campaign.types';
import {
	MediaHero,
	MediaHeroIntro,
	MediaHeroStat,
	MediaHeroStats,
} from '@socialincome/design-system/layout/media-hero/media-hero';
import { getTranslations } from 'next-intl/server';

const HERO_HEADER_IMAGE_WIDTH = 1920;

type Props = {
	campaign: CampaignPage;
	title: string;
	creatorName: string;
	quote: string;
	primaryImage?: HeroHeaderImage | null;
	profilePicture?: HeroHeaderImage | null;
	lang: WebsiteLanguage;
};

export const CampaignHero = async ({ campaign, title, creatorName, quote, primaryImage, profilePicture, lang }: Props) => {
	const [t, tCommon] = await Promise.all([getTranslations('website-campaign'), getTranslations('website-common')]);
	const hasGoal = campaign.goal !== null && campaign.goal !== undefined;
	const raisedPercent = campaign.percentageCollected ?? 0;
	const isActive = campaign.isActive;
	const scaledDimensions = primaryImage?.filename
		? getScaledAssetDimensions({ filename: primaryImage.filename }, HERO_HEADER_IMAGE_WIDTH)
		: null;
	const heroImageSrc =
		scaledDimensions && primaryImage?.filename
			? formatStoryblokResizeUrl(primaryImage.filename, scaledDimensions.width, scaledDimensions.height)
			: null;
	const objectPosition = getStoryblokImageObjectPosition(primaryImage);
	const heroImageAlt = primaryImage?.alt ?? title;
	const locale = getSafeNumberFormatLocale(lang);
	const { remainingDays, progress: daysProgress } = getCampaignDaysRemaining({
		endDate: campaign.endDate,
		createdAt: campaign.createdAt,
	});
	const donationFormProps = {
		campaignId: campaign.id,
		quote,
		creatorName,
		profilePicture,
	};
	const raisedLabel = hasGoal
		? tCommon('campaigns-page.raised-percentage', { percentage: raisedPercent, currency: campaign.currency })
		: tCommon('campaigns-page.raised-currency', { currency: campaign.currency });
	const contributionsLabel =
		campaign.numberOfContributions > 0 ? t('campaign.contributions', { count: campaign.numberOfContributions }) : null;
	const fundraisingPillLabels = isActive ? buildCampaignFundraisingPillLabels(campaign, remainingDays, t, locale) : [];

	return (
		<MediaHero
			image={heroImageSrc ? { src: heroImageSrc, alt: heroImageAlt, objectPosition } : null}
			overlay="strong"
			mobileMedia="fade"
			top={fundraisingPillLabels.length > 0 ? <CampaignFundraisingPills labels={fundraisingPillLabels} /> : null}
			aside={isActive ? <CampaignDonationFormServer {...donationFormProps} /> : null}
			mobileAside={isActive ? <CampaignDonationFormServer {...donationFormProps} /> : null}
		>
			<MediaHeroIntro title={title} kicker={t('campaign.by', { creator: creatorName })} shadow />
			<MediaHeroStats>
				<MediaHeroStat
					label={contributionsLabel ? `${raisedLabel} · ${contributionsLabel}` : raisedLabel}
					value={formatNumberLocale(campaign.amountCollected ?? 0, locale)}
					target={hasGoal ? formatNumberLocale(campaign.goal ?? 0, locale) : undefined}
					progress={hasGoal ? raisedPercent : undefined}
				/>
				<MediaHeroStat
					label={t('campaign.days-left')}
					value={formatNumberLocale(remainingDays, locale)}
					progress={hasGoal ? daysProgress : undefined}
				/>
			</MediaHeroStats>
		</MediaHero>
	);
};
