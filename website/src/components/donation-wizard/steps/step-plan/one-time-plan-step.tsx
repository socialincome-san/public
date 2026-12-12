'use client';

import { Button } from '@socialincome/design-system/actions/button/button';
import { PlanTile } from '@socialincome/design-system/forms/plan-tile/plan-tile';
import { CheckoutFooter } from '@socialincome/design-system/navigation/checkout-footer/checkout-footer';
import { useTranslations } from 'next-intl';
import { getDonationWizardCardClass } from '../../utils/donation-wizard-layout';
import { selectOneTimePlanView, selectPaybackPlanView } from '../../wizard/donation-machine-selectors';
import type { DonationWizardStepProps } from '../../wizard/types';
import { WizardFooter } from '../../wizard/wizard-footer';
import { PlanTileImpact, PlanTileImpactHint } from './plan-tile-impact';

export const OneTimePlanStep = ({ state, send }: DonationWizardStepProps) => {
	const t = useTranslations('donation-wizard');
	const { currency } = state.context;
	const view = selectOneTimePlanView(state.context);
	const payback = selectPaybackPlanView(state.context);

	return (
		<div className={getDonationWizardCardClass('stepPlanOneTime')} data-testid="donation-wizard-step-one-time-plan">
			<div className="grid grid-cols-2 gap-2.5 pt-0.5 lg:flex-1">
				{payback ? (
					<>
						<PlanTile
							label={t('stepPlan.your-amount')}
							amount={`${currency} ${payback.amount}`}
							caption={t('calculator.once')}
							footer={<PlanTileImpact {...payback.impact} />}
							footerAction={<PlanTileImpactHint />}
							selected={!payback.extraSelected}
							onSelect={() => send({ type: 'SET_PAYBACK_EXTRA', value: false })}
							testId="donation-wizard-plan-tier-1x"
						/>
						<PlanTile
							label={t('stepPlan.payback-extra')}
							amount={`${currency} ${payback.extraAmount}`}
							caption={t('calculator.once')}
							highlight={t('stepPlan.payback-extra-badge')}
							footer={<PlanTileImpact {...payback.extraImpact} />}
							footerAction={<PlanTileImpactHint />}
							selected={payback.extraSelected}
							onSelect={() => send({ type: 'SET_PAYBACK_EXTRA', value: true })}
							testId="donation-wizard-plan-tier-2x"
						/>
					</>
				) : (
					<>
						<PlanTile
							label={t('stepAmount.one-time')}
							amount={`${currency} ${view.oneTimeAmount}`}
							caption={t('calculator.once')}
							footer={<PlanTileImpact {...view.oneTimeImpact} />}
							footerAction={<PlanTileImpactHint />}
							selected={view.oneTimePlanChoice === 'one-time'}
							onSelect={() => send({ type: 'SET_ONE_TIME_PLAN_CHOICE', value: 'one-time' })}
							testId="donation-wizard-plan-tier-1x"
						/>
						<PlanTile
							label={t('stepAmount.monthly')}
							amount={`${currency} ${view.monthlyUpsellAmount}`}
							amountSuffix={t('stepPlan.per-month')}
							caption={t('stepPlan.per-year', { amount: `${currency} ${view.monthlyUpsellAmount * 12}` })}
							captionNote={t('stepPlan.helps-more')}
							footer={t('impact.cancel-anytime')}
							selected={view.oneTimePlanChoice === 'monthly-half'}
							onSelect={() => send({ type: 'SET_ONE_TIME_PLAN_CHOICE', value: 'monthly-half' })}
							testId="donation-wizard-plan-tier-2x"
						/>
					</>
				)}
			</div>

			<WizardFooter>
				<CheckoutFooter
					primary={
						<Button
							type="button"
							data-testid="donation-wizard-continue"
							onClick={() => send({ type: 'PROCEED_TO_PAYMENT' })}
						>
							{t('stepPlan.choose-payment')}
						</Button>
					}
				/>
			</WizardFooter>
		</div>
	);
};
