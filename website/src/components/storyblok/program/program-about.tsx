import type { ResolvedProgramCountry } from '@/components/storyblok/country/resolve-country-name';
import { getLocalPartnerPortalSlug } from '@/components/storyblok/local-partner/local-partner.utils';
import { buildProgramAboutContent } from '@/components/storyblok/program/build-program-about-content';
import type { ProgramDetailData } from '@/components/storyblok/program/load-program-detail-data';
import { ProgramAboutDialog } from '@/components/storyblok/program/program-about-dialog';
import { ProgramAboutRowValues } from '@/components/storyblok/program/program-about-row-values';
import { createWalletImageFromStoryblokAsset } from '@/components/wallet/wallet-image-utils';
import { translateCountryName } from '@/lib/i18n/country-name';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { ProgramFinancesDisplayAmounts } from '@/modules/programs/program.types';
import { getLocalPartnersAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { DetailPanel } from '@socialincome/design-system/data-display/detail-panel/detail-panel';
import { Wallet } from '@socialincome/design-system/data-display/wallet/wallet';
import { getTranslations } from 'next-intl/server';

type Props = {
	programDetailData: ProgramDetailData;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	resolvedCountry?: ResolvedProgramCountry;
	financesDisplayAmounts?: ProgramFinancesDisplayAmounts;
};

export const ProgramAbout = async ({
	programDetailData,
	lang,
	currency,
	resolvedCountry,
	financesDisplayAmounts,
}: Props) => {
	const [t, tCountries, localPartnersResult] = await Promise.all([
		getTranslations('website-common'),
		getTranslations('countries'),
		getLocalPartnersAction(lang),
	]);
	const localPartnerStorySlugsByPortalSlug = Object.fromEntries(
		(localPartnersResult.success ? localPartnersResult.data : []).flatMap((story) => {
			const portalSlug = getLocalPartnerPortalSlug(story.content);

			return portalSlug ? [[portalSlug, story.slug]] : [];
		}),
	);
	const programCountryIsoCode = programDetailData.programDetails?.countryIsoCode;
	const country = programCountryIsoCode
		? programCountryIsoCode === resolvedCountry?.isoCode
			? { text: resolvedCountry.name, href: resolvedCountry.href }
			: { text: translateCountryName(tCountries, programCountryIsoCode) }
		: undefined;
	const content = buildProgramAboutContent({
		programDetailData,
		t,
		lang,
		currency,
		country,
		financesDisplayAmounts,
		localPartnerStorySlugsByPortalSlug,
	});
	const aboutTitle = t('program-detail-page.about-title');
	const { title, images = [] } = programDetailData;
	const [primaryAsset, secondaryAsset, tertiaryAsset] = images;
	const primaryImage = createWalletImageFromStoryblokAsset(primaryAsset, title);
	const walletImages = primaryImage
		? {
				primaryImage,
				hoverEffectImage1:
					createWalletImageFromStoryblokAsset(secondaryAsset, title, primaryImage, { preserveFallbackAlt: true }) ??
					primaryImage,
				hoverEffectImage2:
					createWalletImageFromStoryblokAsset(tertiaryAsset, title, primaryImage, { preserveFallbackAlt: true }) ??
					primaryImage,
			}
		: undefined;
	const hasDialogContent = content.overlaySections.length > 0;

	return (
		<DetailPanel
			title={aboutTitle}
			action={
				hasDialogContent ? (
					<ProgramAboutDialog
						aboutTitle={aboutTitle}
						viewDetailsLabel={t('program-detail-page.view-details')}
						closeAriaLabel={t('program-detail-page.close')}
						content={content}
						wallet={<Wallet size="sm" title={title} images={walletImages} />}
					/>
				) : null
			}
		>
			{content.description ? <p className="text-foreground text-base">{content.description}</p> : null}

			<dl className="flex flex-col gap-1 text-base">
				{content.cardRows.map((row) => (
					<div key={row.label} className="grid grid-cols-2 gap-2">
						<dt className="font-bold">{row.label}</dt>
						<dd>
							<ProgramAboutRowValues values={row.values} />
						</dd>
					</div>
				))}
			</dl>
		</DetailPanel>
	);
};
