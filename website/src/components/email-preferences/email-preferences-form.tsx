'use client';

import { handleResult } from '@/lib/result-client';
import { changeEmailPreferenceAction } from '@/modules/email-preferences/email-preferences.actions';
import type { EmailPreferenceChange } from '@/modules/email-preferences/email-preferences.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { Callout } from '@socialincome/design-system/data-display/callout/callout';
import { PreferenceList } from '@socialincome/design-system/data-display/preference-list/preference-list';
import { useTransition } from 'react';
import toast from 'react-hot-toast';

export type EmailPreferenceRow = {
	id: string;
	title: string;
	description: string;
	status: string;
	progress?: number;
	action?: { label: string; change: EmailPreferenceChange; primary: boolean };
};

type Props = {
	rows: EmailPreferenceRow[];
	unsubscribeAll?: { label: string };
	essential: { title: string; description: string };
	updateError: string;
};

export const EmailPreferencesForm = ({ rows, unsubscribeAll, essential, updateError }: Props) => {
	const [pending, startTransition] = useTransition();

	const change = (preferenceChange: EmailPreferenceChange) =>
		startTransition(async () => {
			try {
				const result = await changeEmailPreferenceAction(preferenceChange);
				handleResult(result, { onError: () => toast.error(updateError) });
			} catch {
				// Offline, for example. Uncaught, it would replace the page with the error boundary.
				toast.error(updateError);
			}
		});

	return (
		<div className="flex flex-col gap-6">
			<PreferenceList
				items={rows.map(({ action, ...row }) => ({
					...row,
					action: action ? (
						<Button
							variant={action.primary ? 'default' : 'outline'}
							size="sm"
							disabled={pending}
							onClick={() => change(action.change)}
						>
							{action.label}
						</Button>
					) : undefined,
				}))}
			/>
			{unsubscribeAll ? (
				<div className="flex justify-end">
					<Button variant="link" size="inline" disabled={pending} onClick={() => change('unsubscribe-all')}>
						{unsubscribeAll.label}
					</Button>
				</div>
			) : null}
			<Callout title={essential.title} description={essential.description} />
		</div>
	);
};
