import type { AnySearchParams } from '@/app/page-props';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getJournalOverviewPageDataAction } from '@/modules/journal/journal.actions';
import { getTranslations } from 'next-intl/server';

const getStringParam = (searchParams: AnySearchParams, key: string) => {
	const value = searchParams[key];

	return typeof value === 'string' ? value : undefined;
};

export const getJournalSearchQuery = (searchParams: AnySearchParams) => getStringParam(searchParams, 'q') ?? '';

export const hasJournalFilter = (searchParams: AnySearchParams) =>
	Boolean(getStringParam(searchParams, 'tag')) || Boolean(getStringParam(searchParams, 'type'));

// The page and its blocks ask with the same arguments, so they share one cached result
export const loadJournalOverview = async (
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
	searchParams: AnySearchParams,
) => {
	const [t, tCommon] = await Promise.all([
		getTranslations({ locale: lang, namespace: 'website-journal' }),
		getTranslations({ locale: lang, namespace: 'website-common' }),
	]);

	return getJournalOverviewPageDataAction({
		lang,
		currency,
		labels: {
			homeLabel: tCommon('breadcrumb.home'),
			journalLabel: t('overview.title'),
			overviewTitle: t('overview.title'),
			overviewDescription: t('overview.description'),
		},
		filter: { tagSlug: getStringParam(searchParams, 'tag'), articleTypeSlug: getStringParam(searchParams, 'type') },
	});
};
