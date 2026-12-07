'use client';

import { SuccessBanner } from '@socialincome/design-system/feedback/success-banner/success-banner';
import { useTranslations } from 'next-intl';

type OnboardingSuccessHeaderProps = {
	amountLine: string | undefined;
	accountCreated?: boolean;
};

export const OnboardingSuccessHeader = ({ amountLine, accountCreated = true }: OnboardingSuccessHeaderProps) => {
	const t = useTranslations('donation-wizard');

	return (
		<SuccessBanner
			title={amountLine ?? t('thankYou.message')}
			description={accountCreated ? t('onboarding.accountCreatedDescription') : undefined}
		/>
	);
};
