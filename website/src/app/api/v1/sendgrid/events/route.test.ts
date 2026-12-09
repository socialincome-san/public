const mockHandleSendgridEvents = jest.fn();
const mockSendSlackAlert = jest.fn();

jest.mock('@/modules/mail/mail.service', () => ({
	handleSendgridEvents: mockHandleSendgridEvents,
}));

jest.mock('@/lib/utils/slack-alert', () => ({
	sendSlackAlert: mockSendSlackAlert,
}));

import { NextRequest } from 'next/server';
import { POST } from './route';

const rawBody = '[{"event":"delivered","timestamp":1700000000}]';

const signedRequest = () =>
	new NextRequest('https://example.org/api/v1/sendgrid/events', {
		method: 'POST',
		headers: {
			'x-twilio-email-event-webhook-signature': 'signature',
			'x-twilio-email-event-webhook-timestamp': '1700000000',
		},
		body: rawBody,
	});

describe('SendGrid event webhook route', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'warn').mockImplementation(() => undefined);
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockHandleSendgridEvents.mockResolvedValue({ success: true, data: { updated: 1 } });
	});

	test('rejects a request without signature headers', async () => {
		const response = await POST(
			new NextRequest('https://example.org/api/v1/sendgrid/events', { method: 'POST', body: rawBody }),
		);

		expect(response.status).toBe(403);
		expect(mockHandleSendgridEvents).not.toHaveBeenCalled();
	});

	test('passes the unparsed body to the signature check', async () => {
		const response = await POST(signedRequest());

		expect(response.status).toBe(200);
		expect(mockHandleSendgridEvents).toHaveBeenCalledWith({
			signature: 'signature',
			timestamp: '1700000000',
			rawBody,
		});
	});

	test.each([403, 400])('answers %i without a Slack alert', async (status) => {
		mockHandleSendgridEvents.mockResolvedValue({ success: false, error: 'Rejected', status });

		const response = await POST(signedRequest());

		expect(response.status).toBe(status);
		expect(mockSendSlackAlert).not.toHaveBeenCalled();
	});

	test('answers 503 without a Slack alert while the webhook is not configured', async () => {
		mockHandleSendgridEvents.mockResolvedValue({
			success: false,
			error: 'SendGrid event webhook is not configured',
			status: 503,
		});

		const response = await POST(signedRequest());

		expect(response.status).toBe(503);
		expect(mockSendSlackAlert).not.toHaveBeenCalled();
	});

	test('alerts Slack when the events cannot be applied', async () => {
		mockHandleSendgridEvents.mockResolvedValue({ success: false, error: 'Could not apply SendGrid events' });

		const response = await POST(signedRequest());

		expect(response.status).toBe(500);
		expect(mockSendSlackAlert).toHaveBeenCalledWith('SendGrid event webhook failed', {
			error: 'Could not apply SendGrid events',
		});
	});
});
