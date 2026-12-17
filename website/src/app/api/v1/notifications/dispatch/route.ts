import { sendSlackAlert } from '@/lib/utils/slack-alert';
import { dispatchScheduledNotifications } from '@/modules/mail/mail-sequences.service';
import { withSchedulerAuth } from '@/server/scheduler-auth';
import { NextResponse } from 'next/server';

export const maxDuration = 300;

export const GET = withSchedulerAuth(async () => {
	const result = await dispatchScheduledNotifications();
	if (!result.success) {
		sendSlackAlert('Notification dispatch failed', { error: result.error });

		return NextResponse.json({ ok: false, error: 'Internal server error' }, { status: 500 });
	}

	return NextResponse.json(result.data);
});
