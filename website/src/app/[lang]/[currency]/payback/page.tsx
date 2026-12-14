import type { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { getPageMetadata } from '@/app/[lang]/[currency]/page-metadata';
import { PaybackLinkBuilder } from '@/components/donation-wizard/payback/payback-link-builder';
import { defaultLanguage, isMainWebsiteLanguage, toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { PageIntro } from '@socialincome/design-system/layout/page-intro/page-intro';
import { getTranslations } from 'next-intl/server';

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const lang = toWebsiteLanguage((await params).lang);
	const t = await getTranslations({ locale: lang, namespace: 'website-donate.payback' });

	return {
		...(await getPageMetadata(lang, 'payback', { title: t('title'), description: t('description') })),
		// A tool for sending links, not a page to find through search
		robots: { index: false, follow: false },
	};
};

export default async function PaybackPage({ params }: DefaultPageProps) {
	const { lang, currency } = await params;
	const t = await getTranslations('website-donate.payback');

	return (
		<BlockWrapper marginTop="none">
			<div className="mx-auto flex max-w-xl flex-col gap-8 pt-9">
				<PageIntro title={t('title')} description={t('description')} />
				<PaybackLinkBuilder
					defaultLanguage={isMainWebsiteLanguage(lang) ? lang : defaultLanguage}
					defaultCurrency={toWebsiteCurrency(currency)}
				/>
			</div>
		</BlockWrapper>
	);
}
