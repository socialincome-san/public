import de from '@/lib/i18n/locales/de/emails.json';
import en from '@/lib/i18n/locales/en/emails.json';
import fr from '@/lib/i18n/locales/fr/emails.json';
import it from '@/lib/i18n/locales/it/emails.json';
import type { MonthlySummary } from '@/modules/monthly-summaries/monthly-summary.types';
import { renderNotification } from './mail-templates.service';
import { emailLanguages } from './mail.types';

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

const emailMessages = { de, en, fr, it };

const keysOf = (tree: Record<string, unknown>, prefix = ''): string[] =>
	Object.entries(tree).flatMap(([key, value]) =>
		typeof value === 'object' && value !== null && !Array.isArray(value)
			? keysOf(Object.fromEntries(Object.entries(value)), `${prefix}${key}.`)
			: [`${prefix}${key}`],
	);

describe('renderNotification', () => {
	const originalTemplateId = process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID;

	afterEach(() => {
		if (originalTemplateId === undefined) {
			delete process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID;
		} else {
			process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID = originalTemplateId;
		}
	});

	test('refuses to send the monthly summary without its SendGrid template', async () => {
		delete process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID;

		await expect(renderNotification({ type: 'monthly-summary', data: summary }, 'en', 'send')).resolves.toEqual({
			success: false,
			error: 'Missing monthly summary SendGrid template',
		});
	});

	test('previews the monthly summary as text without its SendGrid template', async () => {
		delete process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID;

		const result = await renderNotification({ type: 'monthly-summary', data: summary }, 'en', 'preview');

		expect(result.success && result.data.subject).toBe('Monthly summary — August 2026');
		expect(result.success && result.data.template).toBeUndefined();
	});

	test('sends the monthly summary with its SendGrid template', async () => {
		process.env.SENDGRID_MONTHLY_SUMMARY_TEMPLATE_ID = 'd-template-id';

		const result = await renderNotification({ type: 'monthly-summary', data: summary }, 'en', 'send');

		expect(result.success && result.data.template?.id).toBe('d-template-id');
	});

	test('renders the campaign created email', async () => {
		const result = await renderNotification(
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
			'en',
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

	test('says when a created campaign is private and has no goal', async () => {
		const result = await renderNotification(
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
			'en',
			'send',
		);

		const text = result.success ? result.data.text : '';
		expect(text).toContain('It is private and will not be listed.');
		expect(text).toContain('Goal: none');
		expect(text).not.toContain('no account yet');
	});

	test('renders the campaign edited email', async () => {
		const result = await renderNotification(
			{
				type: 'campaign-edited',
				data: {
					...campaign,
					editorName: 'Ada',
					changedFields: ['title', 'goal'],
					hadUnpublishedChanges: true,
				},
			},
			'en',
			'send',
		);

		const email = result.success ? result.data : null;
		expect(email?.subject).toBe('Campaign edited: My Campaign');
		expect(email?.text).toContain('Ada edited the campaign "My Campaign"');
		expect(email?.text).toContain('Changed: title, goal');
		expect(email?.text).toContain('unpublished changes');
	});

	test.each(emailLanguages)('previews the first newsletter welcome email in %s', async (language) => {
		const messages = emailMessages[language]['newsletter-welcome-1'];

		const result = await renderNotification(
			{ type: 'newsletter-welcome-1', data: { firstName: 'Lea' } },
			language,
			'preview',
		);

		const email = result.success ? result.data : null;
		expect(email?.subject).toBe(messages.subject.replace('{name}', 'Lea'));
		expect(email?.html).toContain(`lang="${language}"`);
		expect(email?.html).toContain(messages.title);
		expect(email?.html).toContain(emailMessages[language]['welcome-letter'].greeting.replace('{name}', 'Lea'));
		expect(email?.html).toContain(`alt="${messages['video-alt']}"`);
		expect(email?.html).toContain(emailMessages[language]['welcome-letter'].step.replace('{step}', '1'));
		expect(email?.text).toContain(messages.quote);
	});

	test('keeps the welcome header readable when the Gmail app forces dark mode', async () => {
		const result = await renderNotification({ type: 'donor-welcome-1', data: { firstName: 'Lea' } }, 'en', 'preview');

		const html = result.success ? result.data.html : null;
		expect(html).toContain('<div style="background-color:#fdf6e8"><div style="background-image:linear-gradient(');
		expect(html).toContain('class="letter-logo-plate"');
	});

	test('greets newsletter subscribers without a first name', async () => {
		const result = await renderNotification({ type: 'newsletter-welcome-1', data: { firstName: null } }, 'it', 'preview');

		const email = result.success ? result.data : null;
		expect(email?.subject).toBe(it['newsletter-welcome-1']['subject-without-name']);
		expect(email?.text).toContain(it['welcome-letter']['greeting-without-name']);
	});

	test.each(
		emailLanguages.flatMap((language) =>
			(
				[
					'newsletter-welcome-2',
					'newsletter-welcome-3',
					'newsletter-welcome-4',
					'donor-welcome-1',
					'donor-welcome-2',
					'donor-welcome-3',
					'donor-welcome-4',
				] as const
			).map((type) => ({
				type,
				language,
			})),
		),
	)('previews $type in $language', async ({ type, language }) => {
		const messages = emailMessages[language][type];

		const result = await renderNotification({ type, data: { firstName: null } }, language, 'preview');

		const email = result.success ? result.data : null;
		expect(email?.subject).toBe(messages.subject);
		expect(email?.html).toContain(`lang="${language}"`);
		expect(email?.text).toContain(emailMessages[language]['welcome-letter']['greeting-without-name']);
	});

	test('greets by name in the title of the last welcome email', async () => {
		const result = await renderNotification({ type: 'newsletter-welcome-4', data: { firstName: 'Lea' } }, 'en', 'preview');

		expect(result.success && result.data.html).toContain('If not now, when? Join us, Lea.');
	});

	test.each(['newsletter-welcome-2', 'donor-welcome-1'] as const)(
		'sends %s with the SendGrid unsubscribe links',
		async (type) => {
			const result = await renderNotification({ type, data: { firstName: 'Lea' } }, 'de', 'send');

			const email = result.success ? result.data : null;
			expect(email?.html).toContain('href="<%asm_group_unsubscribe_raw_url%>"');
			expect(email?.html).toContain('href="<%asm_preferences_raw_url%>"');
			expect(email?.text).toContain('<%asm_group_unsubscribe_raw_url%>');
			expect(`${email?.html}${email?.text}`).not.toContain('unsubscribe.invalid');
		},
	);

	test.each(['de', 'fr', 'it'] as const)('translates every email text into %s', (language) => {
		expect(keysOf(emailMessages[language])).toEqual(keysOf(en));
	});
});
