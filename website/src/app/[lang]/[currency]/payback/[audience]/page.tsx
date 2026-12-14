import type { DefaultLayoutProps, DefaultParams } from '@/app/[lang]/[currency]';
import { ContentPage, getContentPageMetadata } from '@/app/[lang]/[currency]/content-page';
import {
	buildPaybackLink,
	isPaybackAudience,
	parsePaybackRequest,
	PAYBACK_AUDIENCES,
	PAYBACK_DONATE_PATH_TAILS,
} from '@/components/donation-wizard/payback/payback-link';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { getPageStoryPath } from '@/lib/storyblok/storyblok-paths';
import { formatPageTitle } from '@/lib/utils/metadata';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

type Props = DefaultLayoutProps<DefaultParams & { audience: string }> & {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateStaticParams = () => PAYBACK_AUDIENCES.map((audience) => ({ audience }));

// A repeated parameter arrives as a list; like the wizard, which reads the address bar, take its first value.
const toFirstValues = (searchParams: Record<string, string | string[] | undefined>) =>
	new URLSearchParams(
		Object.entries(searchParams).flatMap(([key, value]) => {
			const first = Array.isArray(value) ? value[0] : value;

			return first === undefined ? [] : [[key, first]];
		}),
	);

// The donate page itself is prerendered for everyone, so only this route can give a payback link its own preview.
export const generateMetadata = async ({ params, searchParams }: Props) => {
	const { lang: rawLang, currency, audience } = await params;
	if (!isPaybackAudience(audience)) {
		return {};
	}
	const lang = toWebsiteLanguage(rawLang);
	const pathTail = PAYBACK_DONATE_PATH_TAILS[audience];
	const [metadata, t] = await Promise.all([
		getContentPageMetadata(getPageStoryPath(pathTail), lang, pathTail),
		getTranslations({ locale: lang, namespace: 'website-donate.payback' }),
	]);
	const websiteCurrency = toWebsiteCurrency(currency);
	const payback = parsePaybackRequest(toFirstValues(await searchParams), websiteCurrency);
	const robots = { index: false, follow: false };
	if (!payback) {
		return { ...metadata, robots };
	}

	const amount = `${websiteCurrency} ${payback.amount}`;
	const title = formatPageTitle(
		payback.name ? t('preview-title-for-name', { name: payback.name, amount }) : t('preview-title', { amount }),
	);

	return {
		...metadata,
		robots,
		title,
		// Facebook and LinkedIn read the preview from og:url, which is otherwise the donate page without the payback
		openGraph: {
			...metadata.openGraph,
			title,
			url: buildPaybackLink({ ...payback, language: lang, currency: websiteCurrency, audience }),
		},
		twitter: { ...metadata.twitter, title },
	};
};

export default async function PaybackDonatePage({ params, searchParams }: Props) {
	const { lang, currency, audience } = await params;
	if (!isPaybackAudience(audience)) {
		notFound();
	}

	return (
		<ContentPage
			storyPath={getPageStoryPath(PAYBACK_DONATE_PATH_TAILS[audience])}
			lang={lang}
			currency={currency}
			searchParams={searchParams.then((values) => Object.fromEntries(toFirstValues(values)))}
		/>
	);
}
