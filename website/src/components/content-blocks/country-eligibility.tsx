import { blockMargins } from '@/components/content-blocks/block-margins';
import { getCountryEligibilityContact } from '@/components/country-eligibility/country-eligibility-contact';
import { CountryEligibilityIntro } from '@/components/country-eligibility/country-eligibility-intro';
import { CountryEligibilityTable } from '@/components/country-eligibility/country-eligibility-table';
import { getCountryPageHrefs } from '@/components/country-eligibility/country-page-hrefs';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { COUNTRY_CONTINENTS, type Continent } from '@/lib/types/country-continents';
import { getCountryEligibilityAction } from '@/modules/countries/country.actions';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

// Mirrors the `countryEligibility` component in Storyblok. Replace it with the generated type the next time
// the Storyblok types are regenerated.
export type CountryEligibilityBlok = {
	continent?: '' | Continent;
	showIntro?: boolean;
	showSearch?: boolean;
	showFilters?: boolean;
	showExpandAll?: boolean;
	// '1' when the intro is the page's heading, which then needs no other h1
	headingLevel?: '' | '1' | '2';
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'countryEligibility';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

type Props = {
	blok: CountryEligibilityBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const CountryEligibilityBlock = async ({ blok, lang, currency }: Props) => {
	const [result, countryPageHrefs, contact] = await Promise.all([
		getCountryEligibilityAction(),
		getCountryPageHrefs(lang, currency),
		blok.showIntro ? getCountryEligibilityContact(lang, currency) : undefined,
	]);

	if (!result.success) {
		const t = await getTranslations('create-program-wizard');

		return (
			<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
				<Alert role="status">
					<AlertDescription>{t('country_eligibility_page.unavailable')}</AlertDescription>
				</Alert>
			</BlockWrapper>
		);
	}

	const rows = blok.continent
		? result.data.filter(({ country }) => COUNTRY_CONTINENTS[country.isoCode] === blok.continent)
		: result.data;

	// Storyblok omits booleans that were never saved, so only an explicit false hides a table option. The intro
	// was added later and is off unless switched on, so blocks placed before it look the same.
	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<div className="space-y-10">
				{blok.showIntro ? (
					<CountryEligibilityIntro
						rows={rows}
						continent={blok.continent}
						contact={contact}
						headingLevel={blok.headingLevel === '1' ? 1 : 2}
					/>
				) : null}
				<CountryEligibilityTable
					rows={rows}
					countryPageHrefs={countryPageHrefs}
					showSearch={blok.showSearch !== false}
					showFilters={blok.showFilters !== false}
					showExpandAll={blok.showExpandAll !== false}
				/>
			</div>
		</BlockWrapper>
	);
};
