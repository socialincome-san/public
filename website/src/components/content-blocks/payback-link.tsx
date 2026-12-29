import { blockMargins } from '@/components/content-blocks/block-margins';
import { PaybackLinkBuilder } from '@/components/donation-wizard/payback/payback-link-builder';
import { defaultLanguage, isMainWebsiteLanguage, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { PageIntro } from '@socialincome/design-system/layout/page-intro/page-intro';
import { storyblokEditable } from '@storyblok/react';

// Mirrors the `paybackLink` component in Storyblok. Replace it with the generated type the next time
// the Storyblok types are regenerated.
export type PaybackLinkBlok = {
	title?: string;
	description?: string;
	// '1' when the title is the page's heading, which then needs no other h1
	headingLevel?: '' | '1' | '2';
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'paybackLink';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

type Props = {
	blok: PaybackLinkBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const PaybackLinkBlock = ({ blok, lang, currency }: Props) => (
	<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
		<div className="mx-auto flex max-w-xl flex-col gap-8">
			<PageIntro
				variant={blok.headingLevel === '1' ? 'page' : 'section'}
				title={blok.title}
				description={blok.description}
			/>
			<PaybackLinkBuilder
				defaultLanguage={isMainWebsiteLanguage(lang) ? lang : defaultLanguage}
				defaultCurrency={currency}
			/>
		</div>
	</BlockWrapper>
);
