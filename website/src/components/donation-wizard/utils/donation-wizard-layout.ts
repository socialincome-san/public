import { cn } from '@socialincome/design-system/cn';
import type { ActiveDonationWizardStep } from '../wizard/get-active-wizard-step';

const COLUMN_NARROW = 'w-full min-w-0 lg:w-[400px] lg:shrink-0';
const COLUMN_FULL = 'w-full min-w-0 lg:col-span-2';

const CARD_BASE = cn('border-input bg-card rounded-3xl border shadow-xs', 'px-4 pt-4 pb-6 sm:px-6 sm:pt-5 sm:pb-7');

const CARD_NARROW = cn(CARD_BASE, 'mx-auto w-full max-w-[400px]');
// The plan options are cards themselves, so they sit on the dialog without another frame
const PLAIN_NARROW = 'mx-auto flex h-full w-full flex-col lg:max-w-[400px]';
const CARD_FULL = cn(CARD_BASE, 'mx-0 w-full max-w-none');
// Unframed like the plan step, so moving between the two keeps the dialog at a similar height. The payment steps that
// follow stay unframed too: the QR bill and Stripe's form bring their own frame, and a second one adds nothing.
const PLAIN_FULL = 'h-full w-full';

/** Full-width column: payment method, Stripe checkout, QR bill. */
const FULL_WIDTH_COLUMN_STEPS = new Set<ActiveDonationWizardStep>(['stepPayment', 'stepStripeCheckout', 'stepQrBill']);

const PLAN_STEPS = new Set<ActiveDonationWizardStep>(['stepPlanMonthly', 'stepPlanOneTime']);

// Donors move back and forth between these, so on desktop they share the plan step's height and the dialog stays put
const SAME_HEIGHT_STEPS = new Set<ActiveDonationWizardStep>([...PLAN_STEPS, 'stepAmount', 'stepPayment']);

type SidePanel = 'impact' | 'qr-hints';

const SIDE_PANEL_BY_STEP: Partial<Record<ActiveDonationWizardStep, SidePanel>> = {
	stepAmount: 'impact',
	stepPlanMonthly: 'impact',
	stepPlanOneTime: 'impact',
	stepQrContact: 'qr-hints',
};

export const getDonationWizardLayout = (step: ActiveDonationWizardStep | null) => {
	const sidePanel = step ? (SIDE_PANEL_BY_STEP[step] ?? null) : null;
	const isFullWidthColumn = step !== null && FULL_WIDTH_COLUMN_STEPS.has(step);
	const isPlanStep = step !== null && PLAN_STEPS.has(step);
	const hasSharedHeight = step !== null && SAME_HEIGHT_STEPS.has(step);

	return {
		columnClass: isFullWidthColumn ? COLUMN_FULL : COLUMN_NARROW,
		cardClass: isPlanStep
			? PLAIN_NARROW
			: step === 'stepAmount'
				? CARD_NARROW
				: step === 'stepPayment' || step === 'stepStripeCheckout' || step === 'stepQrContact' || step === 'stepQrBill'
					? PLAIN_FULL
					: CARD_FULL,
		isPlanStep,
		hasSharedHeight,
		showImpactPanel: sidePanel === 'impact',
		showQrHintsPanel: sidePanel === 'qr-hints',
	};
};

export const getDonationWizardCardClass = (step: ActiveDonationWizardStep) => getDonationWizardLayout(step).cardClass;

/**
 * Size of the generic amount card in the desktop hero slot (lg+), measured in Chrome, English, default form state.
 * The generic card sizes itself to its content (the income row drives the width, so FR renders ~385px and DE hits
 * the 400px cap); cards that replace it in that slot pin themselves to this snapshot. Re-measure if the generic
 * card changes, or give the hero slot an explicit width if both cards must match in every locale.
 */
export const donationHeroCardSizeClass = 'lg:min-h-[395px] lg:w-[381px]';
