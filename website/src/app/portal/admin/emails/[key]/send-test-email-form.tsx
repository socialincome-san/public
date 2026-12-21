'use client';

import { resultFail } from '@/lib/result';
import { handleResult } from '@/lib/result-client';
import { sendTestEmailAction } from '@/modules/mail/mail.actions';
import { Button } from '@socialincome/design-system/actions/button/button';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { Input } from '@socialincome/design-system/forms/input/input';
import { Label } from '@socialincome/design-system/forms/label/label';
import { useState, useTransition, type FormEvent } from 'react';

type SendTestEmailFormProps = {
	emailKey: string;
	language: string;
	defaultEmail: string;
};

type Feedback = { variant: 'default' | 'destructive'; message: string };

export const SendTestEmailForm = ({ emailKey, language, defaultEmail }: SendTestEmailFormProps) => {
	const [email, setEmail] = useState(defaultEmail);
	const [feedback, setFeedback] = useState<Feedback | null>(null);
	const [isPending, startTransition] = useTransition();

	const onSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		setFeedback(null);
		startTransition(async () => {
			// A failed request would otherwise reach the error boundary and replace the whole page.
			const result = await sendTestEmailAction({ key: emailKey, language, email }).catch((error: unknown) => {
				console.error('Could not send test email', { error });

				return resultFail('Could not send test email. It may still arrive, so check the inbox before sending again.');
			});
			handleResult(result, {
				// The form stays mounted when the preview language changes, so the message names the language.
				onSuccess: () =>
					setFeedback({ variant: 'default', message: `Sent the ${language.toUpperCase()} test email to ${email.trim()}.` }),
				onError: (error) => setFeedback({ variant: 'destructive', message: error }),
			});
		});
	};

	return (
		<div className="space-y-3">
			<form onSubmit={onSubmit} className="flex flex-wrap items-end gap-2">
				<div className="min-w-64 flex-1 space-y-2">
					<Label htmlFor="test-email-address">Send this preview as a test email to</Label>
					<Input
						id="test-email-address"
						type="email"
						required
						// Password managers ignore autoComplete="off" and need their own opt-out
						autoComplete="off"
						data-1p-ignore
						data-lpignore="true"
						data-bwignore
						value={email}
						onChange={(event) => setEmail(event.target.value)}
						disabled={isPending}
					/>
				</div>
				<Button type="submit" size="md" disabled={isPending}>
					{isPending ? 'Sending...' : 'Send test'}
				</Button>
			</form>
			{feedback && (
				<Alert variant={feedback.variant}>
					<AlertDescription>{feedback.message}</AlertDescription>
				</Alert>
			)}
		</div>
	);
};
