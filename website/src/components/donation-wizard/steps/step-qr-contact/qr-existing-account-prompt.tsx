'use client';

import { sendMagicLoginLink } from '@/components/login/send-magic-login-link';
import { useAuth } from '@/lib/firebase/hooks/use-auth';
import { useWebsiteBasePath } from '@/lib/i18n/website-currency';
import { Button } from '@socialincome/design-system/actions/button/button';
import { cn } from '@socialincome/design-system/cn';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { AuthStatus } from '@socialincome/design-system/feedback/auth-status/auth-status';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { getDonationWizardCardClass } from '../../utils/donation-wizard-layout';

type Props = {
	email: string;
	// Logged in with another account: a login link would switch accounts, so only offer another email
	signedIn: boolean;
	onUseOtherEmail: () => void;
};

export const QrExistingAccountPrompt = ({ email, signedIn, onUseOtherEmail }: Props) => {
	const t = useTranslations('donation-wizard');
	const { auth } = useAuth();
	const websiteBasePath = useWebsiteBasePath();
	const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
	const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;

	const sendLoginLink = async () => {
		setStatus('sending');
		try {
			await sendMagicLoginLink({
				auth,
				email,
				websiteBasePath,
				returnTo: `${window.location.pathname}${window.location.search}`,
			});
			setStatus('sent');
		} catch {
			setStatus('error');
		}
	};

	const otherEmailButton = (
		<Button type="button" variant="outline" size="md" fullWidth onClick={onUseOtherEmail}>
			{t('stepQrContact.existingAccount.useOtherEmail')}
		</Button>
	);

	return (
		<div
			className={cn(getDonationWizardCardClass('stepQrContact'), 'text-foreground flex w-full flex-col gap-5')}
			data-testid="donation-wizard-qr-existing-account"
		>
			{signedIn ? (
				<AuthStatus
					status="error"
					title={t('stepQrContact.existingAccount.otherAccountTitle')}
					description={t.rich('stepQrContact.existingAccount.otherAccountDescription', { email, strong })}
				>
					{otherEmailButton}
				</AuthStatus>
			) : status === 'sent' ? (
				<AuthStatus
					status="sent"
					title={t('stepQrContact.existingAccount.sentTitle')}
					description={t.rich('stepQrContact.existingAccount.sentDescription', { email, strong })}
					hint={t('stepQrContact.existingAccount.sentHint')}
				>
					{otherEmailButton}
				</AuthStatus>
			) : (
				<AuthStatus
					status="confirm"
					title={t('stepQrContact.existingAccount.title')}
					description={t.rich('stepQrContact.existingAccount.description', { email, strong })}
				>
					{status === 'error' && (
						<Alert variant="destructive">
							<AlertDescription>{t('stepQrContact.existingAccount.sendError')}</AlertDescription>
						</Alert>
					)}
					<Button
						type="button"
						size="md"
						fullWidth
						disabled={status === 'sending'}
						onClick={() => void sendLoginLink()}
						data-testid="donation-wizard-qr-send-login-link"
					>
						{t(status === 'sending' ? 'stepQrContact.existingAccount.sending' : 'stepQrContact.existingAccount.sendLink')}
					</Button>
					{otherEmailButton}
				</AuthStatus>
			)}
		</div>
	);
};
