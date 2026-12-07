'use client';

import { OpenDonationWizardButton } from '@/components/donation-wizard/triggers/open-donation-wizard-button';

type Props = {
	label: string;
	onClick?: () => void;
};

// Opens the donation form in an overlay, so visitors keep their place on the page
export const DonateNavButton = ({ label, onClick }: Props) => (
	<OpenDonationWizardButton label={label} size="md" onBeforeOpen={onClick} analyticsEvent="donate_nav_click" />
);
