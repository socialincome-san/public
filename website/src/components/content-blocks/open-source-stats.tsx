import { blockMargins } from '@/components/content-blocks/block-margins';
import { StatsOverview } from '@/components/open-source/stats-overview';
import { OpenSourceUnavailableMessage } from '@/components/open-source/unavailable-message';
import type { OpenSourceStats } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { getOpenSourceStatsAction } from '@/modules/github/github.actions';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

type Props = {
	blok: OpenSourceStats;
	lang: WebsiteLanguage;
};

export const OpenSourceStatsBlock = async ({ blok, lang }: Props) => {
	const [statsResult, t] = await Promise.all([getOpenSourceStatsAction(), getTranslations('website-open-source')]);

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{statsResult.success ? (
				<StatsOverview stats={statsResult.data} lang={lang} />
			) : (
				// No cards of zeros: they would state that the project has no commits
				<OpenSourceUnavailableMessage message={t('error.unavailable')} />
			)}
		</BlockWrapper>
	);
};
