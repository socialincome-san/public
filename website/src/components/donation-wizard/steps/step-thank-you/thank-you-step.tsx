'use client';

import { useOnboardingAmountLine } from '../../hooks/use-onboarding-amount-line';
import { OnboardingSuccessHeader } from '../../shared/onboarding-success-header';
import type { DonationWizardStepProps } from '../../wizard/types';
import { DonationLoggedInPrompt } from './donation-logged-in-prompt';
import { DonationLoginPrompt } from './donation-login-prompt';

export const ThankYouStep = ({ state, send }: DonationWizardStepProps) => {
	const prefilledEmail = state.context.loginEmail ?? state.context.qrDonor?.email ?? '';
	const amountLine = useOnboardingAmountLine(state.context.completedDonationSummary);
	const closeWizard = () => send({ type: 'CLOSE' });

	return (
		<div className="flex flex-col gap-5 px-4 pt-5 pb-6 sm:px-6 sm:pb-9 md:px-9">
			<OnboardingSuccessHeader amountLine={amountLine} accountCreated={false} />
			{state.context.isLoggedInDonor ? (
				<DonationLoggedInPrompt onDashboardClick={closeWizard} />
			) : (
				<DonationLoginPrompt
					prefilledEmail={prefilledEmail}
					existingAccount={state.context.qrExistingAccount}
					onLoginClick={closeWizard}
				/>
			)}
		</div>
	);
};
