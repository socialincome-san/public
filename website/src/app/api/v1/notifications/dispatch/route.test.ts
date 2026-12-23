const mockDispatchScheduledNotifications = jest.fn();
const mockSendSlackAlert = jest.fn();

jest.mock('@/modules/mail/mail-sequences.service', () => ({
	dispatchScheduledNotifications: mockDispatchScheduledNotifications,
}));

jest.mock('@/lib/utils/slack-alert', () => ({
	sendSlackAlert: mockSendSlackAlert,
}));

import { NextRequest } from 'next/server';
import { GET } from './route';

const request = (authorization?: string) =>
	new NextRequest('https://example.org/api/v1/notifications/dispatch', {
		headers: authorization ? { authorization } : {},
	});

describe('notification dispatch route', () => {
	const originalCronSecret = process.env.CRON_SECRET;

	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'warn').mockImplementation(() => undefined);
		process.env.CRON_SECRET = 'cron-secret';
		mockDispatchScheduledNotifications.mockResolvedValue({
			success: true,
			data: { sent: 2, skipped: 1, failed: 0, claimed: 0 },
		});
	});

	afterEach(() => {
		process.env.CRON_SECRET = originalCronSecret;
	});

	test('rejects a request without the scheduler secret', async () => {
		const response = await GET(request('Bearer wrong'));

		expect(response.status).toBe(401);
		expect(mockDispatchScheduledNotifications).not.toHaveBeenCalled();
	});

	test('dispatches and reports the counts', async () => {
		const response = await GET(request('Bearer cron-secret'));

		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ sent: 2, skipped: 1, failed: 0, claimed: 0 });
		expect(mockSendSlackAlert).not.toHaveBeenCalled();
	});

	test('alerts Slack when the dispatch cannot run', async () => {
		mockDispatchScheduledNotifications.mockResolvedValue({
			success: false,
			error: 'Could not dispatch scheduled notifications',
		});

		const response = await GET(request('Bearer cron-secret'));

		expect(response.status).toBe(500);
		expect(mockSendSlackAlert).toHaveBeenCalledWith('Notification dispatch failed', {
			error: 'Could not dispatch scheduled notifications',
		});
	});
});
