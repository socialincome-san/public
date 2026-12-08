'use client';

import { useWebsiteBasePath } from '@/lib/i18n/website-currency';
import { Button } from '@socialincome/design-system/actions/button/button';
import { ThankYouPanel } from '@socialincome/design-system/feedback/thank-you-panel/thank-you-panel';
import { CheckoutFooter } from '@socialincome/design-system/navigation/checkout-footer/checkout-footer';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

const SUPPORT_EMAIL = 'support@socialincome.org';

type Props = {
	prefilledEmail: string;
	existingAccount: boolean;
	onLoginClick: () => void;
};

export const DonationLoginPrompt = ({ prefilledEmail, existingAccount, onLoginClick }: Props) => {
	const t = useTranslations('donation-wizard');
	const loginPath = `${useWebsiteBasePath()}/login`;
	const loginHref = prefilledEmail ? `${loginPath}?email=${encodeURIComponent(prefilledEmail)}` : loginPath;

	return (
		<ThankYouPanel
			data-testid="donation-wizard-step-thank-you"
			padding="none"
			align="start"
			title={t(existingAccount ? 'thankYou.loginPrompt.existingAccountTitle' : 'thankYou.loginPrompt.title')}
			description={t(
				existingAccount ? 'thankYou.loginPrompt.existingAccountDescription' : 'thankYou.loginPrompt.description',
			)}
			support={{ prefix: t('thankYou.loginPrompt.supportPrefix'), email: SUPPORT_EMAIL }}
			action={
				<CheckoutFooter
					primary={
						<Button asChild>
							<Link href={loginHref} onClick={onLoginClick} data-testid="donation-wizard-login-link">
								{t('thankYou.loginPrompt.loginButton')}
							</Link>
						</Button>
					}
				/>
			}
		/>
	);
};
