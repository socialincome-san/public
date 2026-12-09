import type { MonthlySummary } from '@/modules/monthly-summaries/monthly-summary.types';
import { renderNotification } from './mail-templates.service';

const campaign = { id: 'campaign-1', slug: 'my-campaign', title: 'My Campaign', storyId: 42 };

const stats = {
	recipients: { active: 1, former: 0, suspended: 0, future: 0 },
	candidates: 0,
	payouts: { total: 1, confirmed: 1, contested: 0, failed: 0 },
};

const summary = {
	period: { from: new Date('2026-08-01T00:00:00.000Z'), to: new Date('2026-09-01T00:00:00.000Z') },
	moneyIn: { amountChf: 100, count: 1 },
	moneyOut: { amountChf: 50, count: 1 },
	new: { contributors: 1, campaigns: 0, programs: 0, recipients: 0 },
	stats: { overall: stats, countries: {}, localPartners: [] },
} satisfies MonthlySummary;

describe('renderNotification', () => {
	const originalTemplateId = process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID;

	afterEach(() => {
		if (originalTemplateId === undefined) {
			delete process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID;
		} else {
			process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID = originalTemplateId;
		}
	});

	test('refuses to send the monthly summary without its SendGrid template', () => {
		delete process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID;

		expect(renderNotification({ type: 'monthly-summary', data: summary }, 'send')).toEqual({
			success: false,
			error: 'Missing monthly summary SendGrid template',
		});
	});

	test('previews the monthly summary as text without its SendGrid template', () => {
		delete process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID;

		const result = renderNotification({ type: 'monthly-summary', data: summary }, 'preview');

		expect(result.success && result.data.subject).toBe('Monthly summary — August 2026');
		expect(result.success && result.data.template).toBeUndefined();
	});

	test('sends the monthly summary with its SendGrid template', () => {
		process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID = 'd-template-id';

		const result = renderNotification({ type: 'monthly-summary', data: summary }, 'send');

		expect(result.success && result.data.template?.id).toBe('d-template-id');
	});

	test('renders the campaign created email', () => {
		const result = renderNotification(
			{
				type: 'campaign-created',
				data: {
					...campaign,
					creatorName: 'Alex Creator',
					goal: 5000,
					currency: 'CHF',
					endDate: new Date('2027-01-31T00:00:00.000Z'),
					public: true,
					hasAccount: false,
				},
			},
			'send',
		);

		expect(result.success).toBe(true);
		const email = result.success ? result.data : null;
		expect(email?.subject).toBe('Campaign created: My Campaign');
		expect(email?.text).toContain('Alex Creator created the campaign "My Campaign"');
		expect(email?.text).toContain('once it is approved in Storyblok');
		expect(email?.text).toContain('Goal: CHF 5000');
		expect(email?.text).toContain('Ends: 2027-01-31');
		expect(email?.text).toContain('The creator has no account yet');
		expect(email?.text).toContain('/stories/0/0/42');
	});

	test('says when a created campaign is private and has no goal', () => {
		const result = renderNotification(
			{
				type: 'campaign-created',
				data: {
					...campaign,
					creatorName: 'Alex Creator',
					goal: null,
					currency: 'CHF',
					endDate: new Date('2027-01-31T00:00:00.000Z'),
					public: false,
					hasAccount: true,
				},
			},
			'send',
		);

		const text = result.success ? result.data.text : '';
		expect(text).toContain('It is private and will not be listed.');
		expect(text).toContain('Goal: none');
		expect(text).not.toContain('no account yet');
	});

	test('renders the campaign edited email', () => {
		const result = renderNotification(
			{
				type: 'campaign-edited',
				data: {
					...campaign,
					editorName: 'Ada',
					changedFields: ['title', 'goal'],
					hadUnpublishedChanges: true,
				},
			},
			'send',
		);

		const email = result.success ? result.data : null;
		expect(email?.subject).toBe('Campaign edited: My Campaign');
		expect(email?.text).toContain('Ada edited the campaign "My Campaign"');
		expect(email?.text).toContain('Changed: title, goal');
		expect(email?.text).toContain('unpublished changes');
	});
});
