import { CookieSettingsButton } from '@/components/analytics/cookie-settings-button';
import { DonationForm } from '@/components/donation-wizard/donation-form';
import { Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import { type WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { STORYBLOK_LAYOUT_PATH } from '@/lib/storyblok/storyblok-paths';
import { resolveStoryblokLink } from '@/lib/storyblok/storyblok-utils';
import { now } from '@/lib/utils/now';
import {
	getPathsWithoutFooterDonationFormAction,
	getStoryWithFallbackAction,
} from '@/modules/storyblok-content/storyblok-content.actions';
import { SiteFooter, type SiteFooterSupportedBy } from '@socialincome/design-system/navigation/site-footer/site-footer';
import { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';
import { cacheLife } from 'next/cache';
import { FooterWithDonationForm } from './footer-with-donation-form';

type Props = {
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	showDonationForm: boolean;
};

const getCurrentYear = async () => {
	'use cache';
	cacheLife('days');

	return Promise.resolve(now().getFullYear());
};

export const Footer = async ({ lang, currency, showDonationForm }: Props) => {
	const [t, result, currentYear, hiddenFormResult] = await Promise.all([
		getTranslations('website-common'),
		getStoryWithFallbackAction<ISbStoryData<Layout>>({
			storyPath: STORYBLOK_LAYOUT_PATH,
			language: lang,
		}),
		getCurrentYear(),
		showDonationForm ? getPathsWithoutFooterDonationFormAction(lang) : null,
	]);
	// Editors hide the form per page with "hideFooterDonationForm"; if that list is unavailable, every page shows it.
	const pathsWithoutDonationForm = hiddenFormResult?.success ? hiddenFormResult.data : [];
	const layoutContent = result.success ? result.data.content : undefined;
	const supportedByLogo = layoutContent?.supportedByLogo;
	const supportedByLink = layoutContent?.supportedByUrl;
	const supportedByHref = supportedByLink ? resolveStoryblokLink(supportedByLink, lang, currency) : undefined;
	const supportedBy: SiteFooterSupportedBy | undefined =
		layoutContent?.supportedByLabel && supportedByLogo?.filename
			? {
					label: layoutContent.supportedByLabel,
					logoSrc: supportedByLogo.filename,
					logoAlt: supportedByLogo.alt === '' ? null : supportedByLogo.alt,
					link:
						supportedByHref && supportedByHref !== '#'
							? {
									href: supportedByHref,
									target: supportedByLink?.target,
									ariaLabel: t('footer.supported-by-link-aria'),
								}
							: undefined,
				}
			: undefined;

	const footerProps = {
		groups: (layoutContent?.footerMenu ?? []).map((group) => ({
			id: group._uid,
			label: group.label,
			links: (group.items ?? []).map((item) => ({
				id: item._uid,
				label: item.label,
				href: resolveStoryblokLink(item.link, lang, currency),
				newTab: item.newTab,
				icon: item.icon === '' ? undefined : item.icon,
			})),
		})),
		copyright: layoutContent?.copyrightNotice?.replace('%YEAR%', currentYear.toString()),
		supportedBy,
		legal: <CookieSettingsButton />,
		logoAnimationSrc: 'https://a.storyblok.com/f/109655/x/880b0018b3/social_income_logo_animation_white.json',
	};

	if (!showDonationForm) {
		return <SiteFooter {...footerProps} />;
	}

	return pathsWithoutDonationForm.length > 0 ? (
		<FooterWithDonationForm
			{...footerProps}
			donationForm={<DonationForm />}
			pathsWithoutDonationForm={pathsWithoutDonationForm}
		/>
	) : (
		<SiteFooter {...footerProps} aside={<DonationForm />} />
	);
};
