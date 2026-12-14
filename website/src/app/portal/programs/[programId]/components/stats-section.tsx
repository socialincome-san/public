import { Card } from '@socialincome/design-system/data-display/card/card';
import { getTranslations } from 'next-intl/server';
import { type PropsWithChildren } from 'react';
import { SectionTitle } from './section-title';

export const StatsSection = async ({ children }: PropsWithChildren) => {
	const t = await getTranslations('website-common.program-stats');

	return (
		<div className="space-y-4">
			<SectionTitle>{t('title')}</SectionTitle>
			<Card>
				<div className="space-y-6">{children}</div>
			</Card>
		</div>
	);
};
