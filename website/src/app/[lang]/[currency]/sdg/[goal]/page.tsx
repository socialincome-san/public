import type { DefaultLayoutProps, DefaultParams } from '@/app/[lang]/[currency]';
import { getPageMetadata, getPageStructuredData } from '@/app/[lang]/[currency]/page-metadata';
import { SdgDetail } from '@/components/sdg/sdg-detail';
import { getSdgPathTail, getSdgSlug, parseSdgSlug } from '@/components/sdg/sdg.utils';
import { JsonLd } from '@/components/structured-data/json-ld';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';
import { SDG_GOALS, type SdgGoal } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

type GoalPageProps = DefaultLayoutProps<DefaultParams & { goal: string }>;

export const generateStaticParams = () => SDG_GOALS.map((goal) => ({ goal: getSdgSlug(goal) }));

const getGoalMetadata = async (lang: string, goal: SdgGoal) => {
	const t = await getTranslations({ locale: toWebsiteLanguage(lang), namespace: 'website-sdg' });

	return {
		title: t('label', { goal, title: t(`goals.${goal}.title`) }),
		description: t(`goals.${goal}.statement`),
	};
};

export const generateMetadata = async ({ params }: GoalPageProps) => {
	const { lang, goal: slug } = await params;
	const goal = parseSdgSlug(slug);

	return goal ? getPageMetadata(toWebsiteLanguage(lang), getSdgPathTail(goal), await getGoalMetadata(lang, goal)) : {};
};

export default async function SdgGoalPage({ params }: GoalPageProps) {
	const { lang, currency, goal: slug } = await params;
	const goal = parseSdgSlug(slug);

	if (!goal) {
		notFound();
	}

	const structuredData = await getPageStructuredData(
		toWebsiteLanguage(lang),
		getSdgPathTail(goal),
		await getGoalMetadata(lang, goal),
	);

	return (
		<>
			<JsonLd data={structuredData} />
			<SdgDetail goal={goal} lang={toWebsiteLanguage(lang)} currency={toWebsiteCurrency(currency)} />
		</>
	);
}
