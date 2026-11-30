import type { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { buildBreadcrumbLinks } from '@/components/breadcrumb/build-breadcrumb-links';
import { CountryEligibilityIntro } from '@/components/country-eligibility/country-eligibility-intro';
import { CountryEligibilityTable } from '@/components/country-eligibility/country-eligibility-table';
import { getCountryPageHrefs } from '@/components/country-eligibility/country-page-hrefs';
import { toWebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath } from '@/lib/storyblok/storyblok-paths';
import { createWebsitePersonLink, getPersonAvatarSrc, getPersonDisplayName } from '@/lib/storyblok/storyblok-utils';
import { getCountryEligibility } from '@/modules/countries/country.cache';
import { getPerson } from '@/modules/storyblok-content/storyblok-content.cache';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';

// The person story of whoever maintains the eligibility data
const DATA_CONTACT_SLUG = 'marc-werner';

const PATH_TAIL = 'open-research/country-eligibility';

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = (await params).lang as WebsiteLanguage;
	const t = await getTranslations({ locale: lang, namespace: 'create-program-wizard' });

	return getPageMetadata(lang, PATH_TAIL, {
		title: t('country_eligibility_page.title'),
		description: t('country_eligibility_page.description'),
	});
};

export default async function CountryEligibilityPage({ params }: DefaultPageProps) {
	const { lang, currency } = await params;
	const websiteCurrency = toWebsiteCurrency(currency);
	const [t, result, countryPageHrefs, contactResult] = await Promise.all([
		getTranslations('create-program-wizard'),
		getCountryEligibility(),
		getCountryPageHrefs(lang as WebsiteLanguage, websiteCurrency),
		getPerson(DATA_CONTACT_SLUG, lang),
	]);
	// The story of this page in Storyblok only makes it linkable; its place in the folder gives the crumbs.
	// The folder's crumb links to the open research overview once that page is published.
	const breadcrumbLinks = await buildBreadcrumbLinks({
		fullSlug: getPageStoryPath(PATH_TAIL),
		currentLabel: t('country_eligibility_page.title'),
		lang: lang as WebsiteLanguage,
		currency: websiteCurrency,
	});

	return (
		<BlockWrapper marginTop="none">
			<div className="space-y-10 pt-9">
				<Breadcrumb
					layout="inline"
					links={breadcrumbLinks.map((link, index) =>
						index === 1 ? { ...link, label: t('country_eligibility_page.open_research') } : link,
					)}
				/>
				{result.success ? (
					<>
						<CountryEligibilityIntro
							rows={result.data}
							contact={
								contactResult.success
									? {
											name: getPersonDisplayName(contactResult.data),
											href: createWebsitePersonLink(contactResult.data.slug, lang, websiteCurrency),
											imageSrc: getPersonAvatarSrc(contactResult.data) ?? undefined,
										}
									: undefined
							}
						/>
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
