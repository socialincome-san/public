'use client';

import { Button } from '@socialincome/design-system/actions/button/button';
import {
	CheckoutFooter,
	type CheckoutFooterProps,
} from '@socialincome/design-system/navigation/checkout-footer/checkout-footer';
import { useTranslations } from 'next-intl';
import { formatDonationCurrencyAmount } from '../../utils/donation-formatting';

type Summary = {
	amount: number;
	currency: string;
	showPerMonth: boolean;
};

type QrWizardStepFooterProps = {
	onContinue: () => void;
	continueLabel: string;
	continueDisabled?: boolean;
	continueTestId?: string;
	summary?: Summary;
	surface?: CheckoutFooterProps['surface'];
};

export const QrWizardStepFooter = ({
	onContinue,
	continueLabel,
	continueDisabled = false,
	continueTestId = 'donation-wizard-continue',
	summary,
	surface,
}: QrWizardStepFooterProps) => {
	const t = useTranslations('donation-wizard');

	return (
		<CheckoutFooter
			surface={surface}
			summary={
				summary
					? {
							label: t('stepPayment.your-donation'),
							amount: formatDonationCurrencyAmount(summary.currency, summary.amount),
							suffix: summary.showPerMonth ? t('stepPlan.per-month') : undefined,
						}
					: undefined
			}
			primary={
				<Button type="button" data-testid={continueTestId} disabled={continueDisabled} onClick={onContinue}>
					{continueLabel}
				</Button>
			}
		/>
	);
};
