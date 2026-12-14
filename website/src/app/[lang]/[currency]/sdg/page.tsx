import type { DefaultLayoutProps, DefaultPageProps } from '@/app/[lang]/[currency]';
import { getPageMetadata, getPageStructuredData } from '@/app/[lang]/[currency]/page-metadata';
import { SdgOverview } from '@/components/sdg/sdg-overview';
import { getSdgPathTail } from '@/components/sdg/sdg.utils';
import { JsonLd } from '@/components/structured-data/json-ld';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getTranslations } from 'next-intl/server';

const getOverviewMetadata = async (lang: string) => {
	const t = await getTranslations({ locale: toWebsiteLanguage(lang), namespace: 'website-sdg' });

	return { title: t('overview.title'), description: t('overview.meta-description') };
};

export const generateMetadata = async ({ params }: DefaultLayoutProps) => {
	const { lang } = await params;

	return getPageMetadata(toWebsiteLanguage(lang), getSdgPathTail(), await getOverviewMetadata(lang));
};

export default async function SdgOverviewPage({ params }: DefaultPageProps) {
	const { lang, currency } = await params;
	const structuredData = await getPageStructuredData(
		toWebsiteLanguage(lang),
		getSdgPathTail(),
		await getOverviewMetadata(lang),
	);

	return (
		<>
			<JsonLd data={structuredData} />
			<SdgOverview lang={toWebsiteLanguage(lang)} currency={toWebsiteCurrency(currency)} />
		</>
	);
}
