import { JournalTeasersSection } from '@/components/journal/journal-teasers-section';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getLatestJournalArticlesAction } from '@/modules/journal/journal.actions';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';

type Props = {
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const CampaignJournalTeaser = async ({ lang, currency }: Props) => {
	const [t, articlesResult] = await Promise.all([getTranslations('website-journal'), getLatestJournalArticlesAction(lang)]);

	// The featured layout has three places; the service returns a spare article
	const articles = articlesResult.success ? articlesResult.data.slice(0, 3) : [];

	if (articles.length === 0) {
		return null;
	}

	return (
		<BlockWrapper marginTop="none" marginBottom="none">
			<JournalTeasersSection
				heading={
					<>
						{t('teasers.heading-prefix')}
						<strong>{t('teasers.heading-emphasis')}</strong>
					</>
				}
				articles={articles}
				lang={lang}
				currency={currency}
				journalCtaLabel={t('teasers.goToJournal')}
				videoLabel={t('badge.video')}
			/>
		</BlockWrapper>
	);
};
