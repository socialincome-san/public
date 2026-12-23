const mockIsAdmin = jest.fn();
const mockGroupSentEmailCountsByType = jest.fn();
const mockGroupSentEmailCountsByTypeAndStatus = jest.fn();
const mockRenderNotification = jest.fn();
const mockListSendgridAutomations = jest.fn();
const mockSendTestNotification = jest.fn();

jest.mock('@/modules/users/user.service', () => ({
	isAdmin: mockIsAdmin,
}));

jest.mock('./mail.repository', () => ({
	groupSentEmailCountsByType: mockGroupSentEmailCountsByType,
	groupSentEmailCountsByTypeAndStatus: mockGroupSentEmailCountsByTypeAndStatus,
}));

jest.mock('./mail-templates.service', () => ({
	renderNotification: mockRenderNotification,
}));

jest.mock('@/integrations/sendgrid/sendgrid-automations.integration', () => ({
	listSendgridAutomations: mockListSendgridAutomations,
}));

jest.mock('./mail.service', () => ({
	sendTestNotification: mockSendTestNotification,
}));

import {
	getEmailAutomations,
	getEmailCatalog,
	getEmailCatalogDetail,
	getEmailSequencesOverview,
	sendTestEmail,
} from './mail-catalog.service';

describe('mail catalog service', () => {
	const originalEnv = { ...process.env };

	beforeEach(() => {
		jest.clearAllMocks();
		process.env.SENDGRID_FROM_EMAIL = 'sender@example.com';
		mockIsAdmin.mockResolvedValue({ success: true, data: true });
		mockGroupSentEmailCountsByType.mockResolvedValue({ totals: [], problems: [] });
		mockGroupSentEmailCountsByTypeAndStatus.mockResolvedValue([]);
		mockRenderNotification.mockResolvedValue({ success: true, data: { subject: 'Subject', text: 'Body' } });
		process.env.WELCOME_SEQUENCES_ENABLED = 'true';
	});

	afterEach(() => {
		process.env = { ...originalEnv };
	});

	test('lists live emails with their log counts, then planned and external ones', async () => {
		mockGroupSentEmailCountsByType.mockResolvedValue({
			totals: [{ type: 'campaign-edited', _count: { _all: 4 }, _max: { sentAt: new Date('2026-11-01T10:00:00.000Z') } }],
			problems: [{ type: 'campaign-edited', _count: { _all: 1 } }],
		});

		const result = await getEmailCatalog('admin-1');

		expect(result.success).toBe(true);
		const entries = result.success ? result.data : [];
		expect(entries.find((entry) => entry.key === 'campaign-edited')).toMatchObject({
			status: 'live',
			sentCount: 4,
			problemCount30Days: 1,
			lastSentAt: new Date('2026-11-01T10:00:00.000Z'),
		});
		expect(entries.find((entry) => entry.key === 'newsletter-welcome-1')).toMatchObject({ status: 'live' });
		expect(entries.find((entry) => entry.key === 'welcome-series')).toMatchObject({ status: 'external' });
		expect(entries.find((entry) => entry.key === 'donation-thank-you')).toMatchObject({ status: 'planned' });
	});

	test('lists the welcome series as planned while nobody is enrolled', async () => {
		delete process.env.WELCOME_SEQUENCES_ENABLED;

		const result = await getEmailCatalog('admin-1');

		const entries = result.success ? result.data : [];
		expect(entries.find((entry) => entry.key === 'newsletter-welcome-1')).toMatchObject({ status: 'planned' });
		expect(entries.find((entry) => entry.key === 'donor-welcome-4')).toMatchObject({ status: 'planned' });
		expect(entries.find((entry) => entry.key === 'campaign-edited')).toMatchObject({ status: 'live' });
	});

	test('says when each email of a series goes out, from its delay', async () => {
		const result = await getEmailCatalog('admin-1');

		const entries = result.success ? result.data : [];
		const triggerOf = (key: string) => entries.find((entry) => entry.key === key)?.trigger;
		expect(triggerOf('newsletter-welcome-1')).toBe('Right after the newsletter signup');
		expect(triggerOf('newsletter-welcome-2')).toBe('4 days after the newsletter signup');
		expect(triggerOf('donor-welcome-1')).toBe('30 minutes after the first donation');
		expect(triggerOf('donor-welcome-4')).toBe('31 days after the first donation');
		expect(entries.every((entry) => entry.trigger.length > 0)).toBe(true);
	});

	test('requires admin access', async () => {
		mockIsAdmin.mockResolvedValue({ success: false, error: 'Permission denied' });

		await expect(getEmailCatalog('user-1')).resolves.toEqual({ success: false, error: 'Permission denied' });
		await expect(getEmailCatalogDetail('user-1', 'campaign-edited')).resolves.toEqual({
			success: false,
			error: 'Permission denied',
		});
	});

	test('previews a staff email without receivers when they are not set', async () => {
		delete process.env.CAMPAIGN_NOTIFICATION_RECIPIENTS;

		await expect(getEmailCatalogDetail('admin-1', 'campaign-edited')).resolves.toMatchObject({
			success: true,
			data: { receivers: [], preview: { to: '' } },
		});
	});

	test('previews a live email with sample data and its receivers', async () => {
		process.env.CAMPAIGN_NOTIFICATION_RECIPIENTS = 'staff@example.com';

		const result = await getEmailCatalogDetail('admin-1', 'campaign-edited');

		expect(mockRenderNotification).toHaveBeenCalledWith(
			expect.objectContaining({ type: 'campaign-edited' }),
			'en',
			'preview',
		);
		expect(result).toMatchObject({
			success: true,
			data: {
				from: 'sender@example.com',
				unsubscribeGroup: 'None',
				receivers: ['staff@example.com'],
				preview: {
					from: 'sender@example.com',
					to: 'staff@example.com',
					subject: 'Subject',
					body: 'Body',
					html: null,
					language: 'en',
				},
				previewError: null,
			},
		});
	});

	test('previews an email to one person in the requested language as HTML', async () => {
		mockRenderNotification.mockResolvedValue({
			success: true,
			data: { subject: 'Benvenuto Lea', text: 'Ciao Lea', html: '<html lang="it"></html>' },
		});

		const result = await getEmailCatalogDetail('admin-1', 'newsletter-welcome-1', 'it');

		expect(mockRenderNotification).toHaveBeenCalledWith(
			expect.objectContaining({ type: 'newsletter-welcome-1' }),
			'it',
			'preview',
		);
		expect(result).toMatchObject({
			success: true,
			data: {
				receivers: [],
				preview: { to: 'lea@example.com', html: '<html lang="it"></html>', language: 'it' },
			},
		});
	});

	test('opens a welcome email in English and names its sender and unsubscribe group', async () => {
		process.env.SENDGRID_WELCOME_GROUP_ID = '52';

		const result = await getEmailCatalogDetail('admin-1', 'newsletter-welcome-1');

		expect(mockRenderNotification).toHaveBeenCalledWith(expect.anything(), 'en', 'preview');
		expect(result).toMatchObject({
			success: true,
			data: {
				languages: ['en', 'de', 'fr', 'it'],
				from: 'Aurélie Schmiedlin (Social Income) <aurelie@socialincome.org>',
				unsubscribeGroup: 'Welcome Emails (id 52)',
			},
		});
	});

	test('says when the unsubscribe group of a welcome email is not set', async () => {
		delete process.env.SENDGRID_WELCOME_GROUP_ID;

		await expect(getEmailCatalogDetail('admin-1', 'newsletter-welcome-1')).resolves.toMatchObject({
			success: true,
			data: { unsubscribeGroup: 'Welcome Emails (SENDGRID_WELCOME_GROUP_ID not set)' },
		});
	});

	test('previews in the first language of the email when it is not written in the requested one', async () => {
		await getEmailCatalogDetail('admin-1', 'campaign-edited', 'de');

		expect(mockRenderNotification).toHaveBeenCalledWith(expect.anything(), 'en', 'preview');
	});

	test('has no preview for an email other systems send', async () => {
		await expect(getEmailCatalogDetail('admin-1', 'welcome-series')).resolves.toMatchObject({
			success: true,
			data: { status: 'external', from: null, unsubscribeGroup: null, receivers: [], preview: null, previewError: null },
		});
		expect(mockRenderNotification).not.toHaveBeenCalled();
	});

	test('returns not found for an unknown email', async () => {
		await expect(getEmailCatalogDetail('admin-1', 'unknown')).resolves.toEqual({
			success: false,
			error: 'Email not found',
			status: 404,
		});
	});

	describe('sendTestEmail', () => {
		beforeEach(() => {
			jest.spyOn(console, 'info').mockImplementation(() => undefined);
			mockSendTestNotification.mockResolvedValue({ success: true, data: undefined });
		});

		test('sends the preview sample in the requested language to the given address', async () => {
			await expect(
				sendTestEmail('admin-1', { key: 'newsletter-welcome-1', language: 'fr', email: 'reviewer@example.com' }),
			).resolves.toEqual({ success: true, data: undefined });

			expect(mockSendTestNotification).toHaveBeenCalledWith(
				{ type: 'newsletter-welcome-1', data: { firstName: 'Lea' } },
				{ email: 'reviewer@example.com', language: 'fr' },
			);
		});

		test('sends in the first language of the email when it is not written in the requested one', async () => {
			await sendTestEmail('admin-1', { key: 'campaign-edited', language: 'de', email: 'reviewer@example.com' });

			expect(mockSendTestNotification).toHaveBeenCalledWith(expect.objectContaining({ type: 'campaign-edited' }), {
				email: 'reviewer@example.com',
				language: 'en',
			});
		});

		test('requires admin access', async () => {
			mockIsAdmin.mockResolvedValue({ success: false, error: 'Permission denied' });

			await expect(
				sendTestEmail('user-1', { key: 'newsletter-welcome-1', language: 'en', email: 'reviewer@example.com' }),
			).resolves.toEqual({ success: false, error: 'Permission denied' });
			expect(mockSendTestNotification).not.toHaveBeenCalled();
		});

		test.each(['welcome-series', 'unknown'])('does not send %s, which is not sent from the code', async (key) => {
			await expect(sendTestEmail('admin-1', { key, language: 'en', email: 'reviewer@example.com' })).resolves.toEqual({
				success: false,
				error: 'Email not found',
				status: 404,
			});
			expect(mockSendTestNotification).not.toHaveBeenCalled();
		});

		test('passes a send error on', async () => {
			mockSendTestNotification.mockResolvedValue({ success: false, error: 'Could not send email' });

			await expect(
				sendTestEmail('admin-1', { key: 'newsletter-welcome-1', language: 'en', email: 'reviewer@example.com' }),
			).resolves.toEqual({ success: false, error: 'Could not send email' });
		});
	});

	describe('getEmailSequencesOverview', () => {
		test('lists every series with its steps, conditions and counts per status', async () => {
			mockGroupSentEmailCountsByTypeAndStatus.mockResolvedValue([
				{ type: 'newsletter-welcome-1', status: 'delivered', _count: { _all: 3 } },
				{ type: 'newsletter-welcome-1', status: 'opened', _count: { _all: 2 } },
				{ type: 'newsletter-welcome-1', status: 'skipped', _count: { _all: 1 } },
				{ type: 'newsletter-welcome-2', status: 'scheduled', _count: { _all: 4 } },
				{ type: 'newsletter-welcome-2', status: 'queued', _count: { _all: 1 } },
				{ type: 'donor-welcome-1', status: 'failed', _count: { _all: 2 } },
			]);

			const result = await getEmailSequencesOverview('admin-1');

			expect(result.success).toBe(true);
			const overview = result.success ? result.data : null;
			expect(overview?.enrollmentEnabled).toBe(true);
			expect(overview?.sequences.map(({ key }) => key)).toEqual(['newsletter-welcome', 'donor-welcome']);

			const [newsletter, donor] = overview?.sequences ?? [];
			expect(newsletter).toMatchObject({
				name: 'Newsletter welcome',
				sender: 'Aurélie Schmiedlin (Social Income) <aurelie@socialincome.org>',
			});
			expect(newsletter.steps.map(({ delay }) => delay)).toEqual(['Immediately', 'Day 4', 'Day 8', 'Day 12']);
			expect(newsletter.steps[0]).toEqual({
				type: 'newsletter-welcome-1',
				name: 'Newsletter welcome 1',
				delay: 'Immediately',
				condition: 'Has not donated: no pending or successful contribution',
				stopsWhen: [
					'Donates or announces a bank transfer',
					'Unsubscribes from the SendGrid group in SENDGRID_WELCOME_GROUP_ID',
				],
				counts: { scheduled: 0, sent: 5, skipped: 1, failed: 0 },
			});
			expect(newsletter.steps[1].counts).toEqual({ scheduled: 5, sent: 0, skipped: 0, failed: 0 });

			expect(donor.steps.map(({ delay }) => delay)).toEqual(['30 minutes', 'Day 2', 'Day 5', 'Day 31']);
			expect(donor.steps[0]).toMatchObject({
				condition: 'Has donated: at least one successful contribution',
				counts: { scheduled: 0, sent: 0, skipped: 0, failed: 2 },
			});
			expect(mockGroupSentEmailCountsByTypeAndStatus).toHaveBeenCalledWith(
				expect.arrayContaining(['newsletter-welcome-1', 'donor-welcome-4']),
			);
		});

		test('shows that enrollment is off where the series are not enabled', async () => {
			delete process.env.WELCOME_SEQUENCES_ENABLED;

			await expect(getEmailSequencesOverview('admin-1')).resolves.toMatchObject({
				success: true,
				data: { enrollmentEnabled: false },
			});
		});

		test('requires admin access', async () => {
			mockIsAdmin.mockResolvedValue({ success: false, error: 'Permission denied' });

			await expect(getEmailSequencesOverview('user-1')).resolves.toEqual({ success: false, error: 'Permission denied' });
			expect(mockGroupSentEmailCountsByTypeAndStatus).not.toHaveBeenCalled();
		});

		test('fails with a fixed message when the log cannot be read', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			mockGroupSentEmailCountsByTypeAndStatus.mockRejectedValue(new Error('Database down'));

			await expect(getEmailSequencesOverview('admin-1')).resolves.toEqual({
				success: false,
				error: 'Could not load email series',
			});
		});
	});

	describe('getEmailAutomations', () => {
		test('shows the steps of SendGrid automations', async () => {
			mockListSendgridAutomations.mockResolvedValue({
				success: true,
				data: [
					{
						name: 'Welcome Series (EN)',
						status: 'live',
						steps: [
							{ sendTiming: 'PT0S', subject: 'You made it on the list.' },
							{ sendTiming: 'P4D', subject: 'Who should, if not us?' },
						],
					},
				],
			});

			await expect(getEmailAutomations('welcome-series')).resolves.toEqual({
				success: true,
				data: [
					{
						name: 'Welcome Series (EN)',
						status: 'live',
						steps: [
							{ number: 1, delay: 'Immediately', subject: 'You made it on the list.' },
							{ number: 2, delay: '4 days after the previous email', subject: 'Who should, if not us?' },
						],
					},
				],
			});
			expect(mockListSendgridAutomations).toHaveBeenCalledWith([
				'Welcome Series (EN)',
				'Welcome Series (DE)',
				'Welcome Series (FR)',
			]);
		});

		test('does not call SendGrid for an email without automations', async () => {
			await expect(getEmailAutomations('newsletter')).resolves.toEqual({ success: true, data: [] });
			expect(mockListSendgridAutomations).not.toHaveBeenCalled();
		});

		test('passes a SendGrid error on', async () => {
			mockListSendgridAutomations.mockResolvedValue({ success: false, error: 'Could not load SendGrid automations' });

			await expect(getEmailAutomations('welcome-series')).resolves.toEqual({
				success: false,
				error: 'Could not load SendGrid automations',
			});
		});
	});
});
