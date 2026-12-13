import type { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { getCountryEligibilityContact } from '@/components/country-eligibility/country-eligibility-contact';
import { CountryEligibilityIntro } from '@/components/country-eligibility/country-eligibility-intro';
import { CountryEligibilityTable } from '@/components/country-eligibility/country-eligibility-table';
import { getCountryPageHrefs } from '@/components/country-eligibility/country-page-hrefs';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath } from '@/lib/storyblok/storyblok-paths';
import { getCountryEligibility } from '@/modules/countries/country.cache';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';

const PATH_TAIL = 'open-research/country-eligibility';

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = toWebsiteLanguage((await params).lang);
	const t = await getTranslations({ locale: lang, namespace: 'create-program-wizard' });

	return getPageMetadata(lang, PATH_TAIL, {
		title: t('country_eligibility_page.title'),
		description: t('country_eligibility_page.description'),
	});
};

export default async function CountryEligibilityPage({ params }: DefaultPageProps) {
	const { lang: rawLang, currency } = await params;
	const lang = toWebsiteLanguage(rawLang);
	const websiteCurrency = toWebsiteCurrency(currency);
	const t = await getTranslations('create-program-wizard');
	const [result, countryPageHrefs, contact, breadcrumbLinks] = await Promise.all([
		getCountryEligibility(),
		getCountryPageHrefs(lang, websiteCurrency),
		getCountryEligibilityContact(lang, websiteCurrency),
		// The story of this page in Storyblok only makes it linkable; its place in the folder gives the crumbs.
		// The folder's crumb links to the open research overview once that page is published.
		buildBreadcrumbLinks({
			fullSlug: getPageStoryPath(PATH_TAIL),
			currentLabel: t('country_eligibility_page.title'),
			lang,
			currency: websiteCurrency,
		}),
	]);

	return (
		<BlockWrapper marginTop="none">
			<div className="space-y-10 pt-9">
				<Breadcrumb
					layout="inline"
					// Home, the folder, this page: the folder's name is translated here, not in Storyblok
					links={breadcrumbLinks.map((link, index) =>
						index === 1 ? { ...link, label: t('country_eligibility_page.open_research') } : link,
					)}
				/>
				{result.success ? (
					<>
						<CountryEligibilityIntro rows={result.data} contact={contact} headingLevel={1} />
						<CountryEligibilityTable rows={result.data} countryPageHrefs={countryPageHrefs} />
					</>
				) : (
					<Alert role="status">
						<AlertDescription>{t('country_eligibility_page.unavailable')}</AlertDescription>
					</Alert>
				)}
			</div>
		</BlockWrapper>
	);
}
