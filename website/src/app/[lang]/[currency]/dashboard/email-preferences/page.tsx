import { EmailPreferencesForm, type EmailPreferenceRow } from '@/components/email-preferences/email-preferences-form';
import { getEmailPreferences } from '@/modules/email-preferences/email-preferences.service';
import { JUST_SUBSCRIBED_COOKIE_NAME, type EmailPreferences } from '@/modules/email-preferences/email-preferences.types';
import { requireSession } from '@/server/session';
import { SummaryHeading } from '@socialincome/design-system/data-display/summary-heading/summary-heading';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { getTranslations } from 'next-intl/server';
import { cookies } from 'next/headers';

type Translator = Awaited<ReturnType<typeof getTranslations<'website-me'>>>;

export default async function Page() {
	const contributor = await requireSession('contributor');
	const justSubscribed = (await cookies()).get(JUST_SUBSCRIBED_COOKIE_NAME)?.value === contributor.id;
	const [t, preferencesResult] = await Promise.all([
		getTranslations('website-me'),
		getEmailPreferences(contributor, { justSubscribed }),
	]);

	if (!preferencesResult.success) {
		return (
			<div className="flex flex-col gap-6">
				<SummaryHeading title={t('email-preferences.title')} />
				<Alert variant="destructive">
					<AlertDescription>{t('email-preferences.load-error')}</AlertDescription>
				</Alert>
			</div>
		);
	}

	const preferences = preferencesResult.data;
	const rows = toRows(preferences, t);

	return (
		<div className="flex flex-col gap-6">
			<SummaryHeading
				title={t('email-preferences.title')}
				detail={t('email-preferences.intro', { email: preferences.email })}
			/>
			<EmailPreferencesForm
				rows={rows}
				unsubscribeAll={
					preferences.canUnsubscribeFromAll ? { label: t('email-preferences.actions.unsubscribe-all') } : undefined
				}
				essential={{
					title: t('email-preferences.essential.title'),
					description: t('email-preferences.essential.description'),
				}}
				updateError={t('email-preferences.update-error')}
			/>
		</div>
	);
}

const toRows = (preferences: EmailPreferences, t: Translator): EmailPreferenceRow[] => {
	const rows: EmailPreferenceRow[] = [
		{
			id: 'newsletter',
			title: t('email-preferences.newsletter.title'),
			description: t('email-preferences.newsletter.description'),
			...(preferences.newsletter
				? subscriptionState(preferences.newsletter.subscribed, 'newsletter', t)
				: { status: t('email-preferences.status.unavailable') }),
		},
	];

	const welcome = preferences.welcome;
	if (welcome) {
		const counts = { received: welcome.received, total: welcome.total };
		const progress = Math.round((welcome.received / welcome.total) * 100);
		const states = {
			'not-started': {
				status: t('email-preferences.status.not-started'),
				action: { label: t('email-preferences.actions.start'), change: 'start-welcome', primary: true },
			},
			running: {
				status: t('email-preferences.status.running', counts),
				progress,
				action: { label: t('email-preferences.actions.stop'), change: 'stop-welcome', primary: false },
			},
			stopped: {
				status: t('email-preferences.status.stopped', counts),
				progress,
				action: { label: t('email-preferences.actions.resume'), change: 'resume-welcome', primary: true },
			},
			completed: { status: t('email-preferences.status.completed'), progress: 100 },
		} satisfies Record<typeof welcome.state, Pick<EmailPreferenceRow, 'status' | 'progress' | 'action'>>;

		rows.push({
			id: 'welcome',
			title: t('email-preferences.welcome.title'),
			description: t('email-preferences.welcome.description'),
			...states[welcome.state],
		});
	}

	if (preferences.donations) {
		rows.push({
			id: 'donations',
			title: t('email-preferences.donations.title'),
			description: t('email-preferences.donations.description'),
			...subscriptionState(preferences.donations.subscribed, 'donations', t),
		});
	}

	return rows;
};

const subscriptionState = (
	subscribed: boolean,
	group: 'newsletter' | 'donations',
	t: Translator,
): Pick<EmailPreferenceRow, 'status' | 'action'> =>
	subscribed
		? {
				status: t('email-preferences.status.subscribed'),
				action: { label: t('email-preferences.actions.unsubscribe'), change: `unsubscribe-${group}`, primary: false },
			}
		: {
				status: t('email-preferences.status.not-subscribed'),
				action: { label: t('email-preferences.actions.subscribe'), change: `subscribe-${group}`, primary: true },
			};
