import { getSafeNumberFormatLocale, getWebsiteBasePath, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { formatStoryblokUrl } from '@/lib/storyblok/storyblok-utils';
import { formatNumberLocale } from '@/lib/utils/string-utils';
import type { PublicCampaignCard, PublicCampaignStats } from '@/modules/campaigns/campaign.types';
import { cn } from '@socialincome/design-system/cn';
import { WALLET_IMAGE_SIZES } from '@socialincome/design-system/data-display/wallet/wallet-layer-image';
import { Progress } from '@socialincome/design-system/feedback/progress/progress';
import { getTranslations } from 'next-intl/server';
import NextImage from 'next/image';
import Link from 'next/link';

// The card is taller than wide. A wide crop would be cut again from its centre, which loses the focus point.
const CARD_IMAGE_WIDTH = 4;
const CARD_IMAGE_HEIGHT = 5;

type Props = {
	campaign: PublicCampaignCard;
	stats?: PublicCampaignStats;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const CampaignPreviewWallet = async ({ campaign, stats, lang, currency }: Props) => {
	const t = await getTranslations('website-common');
	const href = `${getWebsiteBasePath(lang, currency)}/campaigns/${campaign.slug}`;
	const locale = getSafeNumberFormatLocale(lang);
	const showProgress = stats?.percentageCollected !== null && stats?.percentageCollected !== undefined;
	const contributionLabel =
		stats?.contributionsCount === 1 ? t('campaigns-page.contribution-singular') : t('campaigns-page.contribution-plural');
	const daysLabel = stats?.daysLeft === 1 ? t('campaigns-page.day-left-singular') : t('campaigns-page.day-left-plural');
	const primaryImage = campaign.primaryImage;
	const image = primaryImage?.filename
		? {
				src: formatStoryblokUrl(primaryImage.filename, CARD_IMAGE_WIDTH, CARD_IMAGE_HEIGHT, primaryImage.focus),
				alt: primaryImage.alt ?? campaign.title,
			}
		: null;

	const content = (
		<article
			className={cn(
				'relative flex h-full min-h-[400px] flex-col overflow-hidden rounded-xl shadow-lg',
				campaign.isActive && 'transition-transform group-hover:-translate-y-1 group-hover:shadow-xl',
			)}
			data-testid="campaign-preview-wallet"
		>
			{image ? (
				<NextImage src={image.src} alt={image.alt} fill sizes={WALLET_IMAGE_SIZES} className="object-cover" />
			) : (
				<div className="bg-primary/20 absolute inset-0" aria-hidden />
			)}
			<div
				className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_0%,transparent_30%,rgb(8,51,68)_58%,rgb(8,51,68)_100%)]"
				aria-hidden
			/>
			<div className="min-h-[191px] flex-1" aria-hidden />
			<div className="relative z-10 px-6 pt-6 pb-8 text-white">
				{campaign.creatorName ? (
					<p className="text-sm leading-5 font-medium drop-shadow-sm">{campaign.creatorName}</p>
				) : null}
				<h3 className="mt-2 text-4xl font-medium break-words drop-shadow-sm">{campaign.title}</h3>
				<div className="mt-6 flex items-end justify-between gap-4">
					<div className="min-w-0">
						{stats?.amountCollected !== null && stats?.amountCollected !== undefined ? (
							<>
								<p className="text-sm font-medium drop-shadow-sm">
									{showProgress
										? t('campaigns-page.raised-percentage', {
												percentage: stats.percentageCollected ?? 0,
												currency: campaign.currency,
											})
										: t('campaigns-page.raised-currency', { currency: campaign.currency })}
								</p>
								<p className="text-4xl font-normal drop-shadow-sm lg:text-5xl xl:text-6xl">
									{formatNumberLocale(stats.amountCollected, locale)}
								</p>
							</>
						) : null}
					</div>
					{stats ? (
						<div className="shrink-0 text-right text-sm font-medium drop-shadow-sm">
							<p>{`${stats.contributionsCount} ${contributionLabel}`}</p>
							<p>{`${stats.daysLeft} ${daysLabel}`}</p>
						</div>
					) : null}
				</div>
				{showProgress ? (
					<div className="mt-3">
						<Progress value={stats?.percentageCollected ?? 0} variant="onDark" />
					</div>
				) : null}
			</div>
		</article>
	);

	if (!campaign.isActive) {
		return <div className="block h-full min-w-0">{content}</div>;
	}

	return (
		<Link href={href} className="group block h-full min-w-0">
			{content}
		</Link>
	);
};
