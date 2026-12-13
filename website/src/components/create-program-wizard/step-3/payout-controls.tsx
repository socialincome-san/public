'use client';

import { PayoutInterval } from '@/generated/prisma/enums';
import { Slider } from '@socialincome/design-system/forms/slider/slider';
import { Tabs, TabsList, TabsTrigger } from '@socialincome/design-system/navigation/tabs/tabs';
import { useTranslations } from 'next-intl';
import { PayoutPerIntervalAmount, type PayoutPerIntervalAmountProps } from './payout-per-interval-amount';

type Props = {
	programDuration: number;
	payoutPerIntervalMin: number;
	payoutPerIntervalMax: number;
	payoutInterval: PayoutInterval;
	onDurationChange: (value: number) => void;
	onPayoutChange: (value: number) => void;
	onIntervalChange: (value: PayoutInterval) => void;
} & PayoutPerIntervalAmountProps;

export const PayoutControls = ({
	programDuration,
	payoutPerIntervalMin,
	payoutPerIntervalMax,
	payoutPerInterval,
	payoutInterval,
	payoutCurrency,
	displayCurrency,
	payoutToDisplayRate,
	onDurationChange,
	onPayoutChange,
	onIntervalChange,
}: Props) => {
	const t = useTranslations('create-program-wizard');

	return (
		<div className="space-y-6">
			<div className="space-y-2">
				<div className="flex justify-between text-sm">
					<span>{t('step3.payout_controls.program_duration')}</span>
					<span className="font-medium">
						{programDuration} {t('common.months')}
					</span>
				</div>

				<Slider
					data-testid="program-duration-slider"
					aria-label={t('step3.payout_controls.program_duration')}
					min={6}
					max={60}
					step={1}
					value={[programDuration]}
					onValueChange={([v]) => onDurationChange(v)}
				/>
			</div>

			<div className="space-y-2">
				<div className="flex justify-between gap-4 text-sm">
					<span>{t('step3.payout_controls.payout_per_interval')}</span>
					<PayoutPerIntervalAmount
						payoutPerInterval={payoutPerInterval}
						payoutCurrency={payoutCurrency}
						displayCurrency={displayCurrency}
						payoutToDisplayRate={payoutToDisplayRate}
					/>
				</div>

				<Slider
					data-testid="payout-per-interval-slider"
					aria-label={t('step3.payout_controls.payout_per_interval')}
					min={payoutPerIntervalMin}
					max={payoutPerIntervalMax}
					step={1}
					value={[payoutPerInterval]}
					onValueChange={([v]) => onPayoutChange(v)}
				/>
			</div>

			<div className="space-y-2">
				<p className="text-sm font-medium">{t('step3.payout_controls.payout_interval')}</p>

				<Tabs
					value={payoutInterval}
					onValueChange={(v) => {
						const interval = Object.values(PayoutInterval).find((option) => option === v);
						if (interval) {
							onIntervalChange(interval);
						}
					}}
				>
					<TabsList>
						<TabsTrigger value="monthly">{t('common.interval.monthly')}</TabsTrigger>
						<TabsTrigger value="quarterly">{t('common.interval.quarterly')}</TabsTrigger>
						<TabsTrigger value="yearly">{t('common.interval.yearly')}</TabsTrigger>
					</TabsList>
				</Tabs>
			</div>
		</div>
	);
};
