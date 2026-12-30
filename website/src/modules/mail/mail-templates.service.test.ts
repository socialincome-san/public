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
	moneyIn: { amountChf: 12500, count: 3 },
	moneyOut: { amountChf: 50, count: 1 },
	new: { contributors: 1, campaigns: 0, programs: 0, recipients: 0 },
	stats: {
		overall: stats,
		countries: { SL: stats },
		localPartners: [{ name: 'Sample Partner', countryIsoCodes: ['SL'], programs: 2, stats }],
	},
} satisfies MonthlySummary;

const emailMessages = { de, en, fr, it };

const keysOf = (tree: Record<string, unknown>, prefix = ''): string[] =>
	Object.entries(tree).flatMap(([key, value]) =>
		typeof value === 'object' && value !== null && !Array.isArray(value)
			? keysOf(Object.fromEntries(Object.entries(value)), `${prefix}${key}.`)
			: [`${prefix}${key}`],
	);

describe('renderNotification', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	test('renders the monthly summary in the letter design', async () => {
		const result = await renderNotification({ type: 'monthly-summary', data: summary }, 'en', 'send');

		const email = result.success ? result.data : null;
		expect(email?.subject).toBe('Monthly summary — August 2026');
		expect(email?.html).toContain('class="letter-title"');
		expect(email?.html).toContain('August 2026');
		expect(email?.text).toContain("In: CHF 12'500 (3 contributions)");
		for (const content of [email?.html, email?.text]) {
			expect(content).toContain('Out: CHF 50 (1 payouts)');
			expect(content).toContain('Sample Partner');
			expect(content).toContain('Programs: 2');
			expect(content).toContain('Payouts: 1 total, 1 confirmed, 0 contested, 0 failed');
		}
		expect(email?.html).toContain('>SL<');
	});

	test.each(['monthly-summary', 'campaign-edited'] as const)('sends %s without unsubscribe links', async (type) => {
		const result = await renderNotification(
			type === 'monthly-summary'
				? { type, data: summary }
				: { type, data: { ...campaign, editorName: 'Ada', changedFields: ['title'], hadUnpublishedChanges: false } },
			'en',
			'send',
		);

		const email = result.success ? result.data : null;
		expect(email?.html).toContain('Zurich, Switzerland');
		expect(`${email?.html}${email?.text}`).not.toMatch(/unsubscribe|asm_/i);
	});

	test('renders the campaign created email', async () => {
		jest.spyOn(Date, 'now').mockReturnValue(new Date('2027-01-01T00:00:00.000Z').getTime());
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
		expect(email?.text).toContain('Alex Creator created the public campaign "My Campaign"');
		expect(email?.text).toContain('once it is approved in Storyblok');
		expect(email?.text).toContain('Goal: CHF 5000');
		expect(email?.text).toContain('Ends: January 31, 2027 (30 days)');
		expect(email?.text).toContain('The creator has no account yet');
		expect(email?.html).toContain('class="letter-title"');
		expect(email?.html).toContain('New campaign: My Campaign');
		expect(email?.html).toContain('/stories/0/0/42');
		expect(email?.html).toContain('/campaigns/my-campaign');
		const html = email?.html ?? '';
		expect(html.indexOf('View campaign')).toBeGreaterThan(-1);
		expect(html.indexOf('View campaign')).toBeLessThan(html.indexOf('Open in Storyblok'));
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
		expect(text).toContain(
			'Alex Creator created the private campaign "My Campaign". The campaign page is live. It will not be listed.',
		);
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
		expect(email?.html).toContain('<li style');
		expect(email?.text).toMatch(/Changed:\s+\W*title\s+\W*goal/);
		expect(email?.text).toContain('unpublished changes');
		expect(email?.html).toContain('/stories/0/0/42');
	});

	describe('login link', () => {
		const loginUrl =
			'https://auth.example.org/__/auth/action?mode=signIn&oobCode=one-time-code&continueUrl=https%3A%2F%2Fsocialincome.org%2Fde%2Fchf%2Fauth%2Fconfirm-login%3Femail%3Dada%2540example.com';
		const hrefOf = (url: string) => `href="${url.replaceAll('&', '&amp;')}"`;

		test.each(emailLanguages)('renders the login link email in %s', async (language) => {
			const result = await renderNotification({ type: 'magic-login-link', data: { loginUrl } }, language, 'send');

			const email = result.success ? result.data : null;
			const texts = emailMessages[language]['login-link'];
			expect(email?.subject).toBe(texts.subject);
			expect(email?.html).toContain('class="letter-title"');
			expect(email?.html).toContain(hrefOf(loginUrl));
			expect(email?.html).toContain(texts.button);
			expect(email?.html).toContain(emailMessages[language].layout.address);
			expect(email?.html).not.toMatch(/unsubscribe|asm_/i);
			expect(email?.text).toContain(loginUrl);
			expect(email?.text).toContain(texts.note);
		});

		test('gives the log a copy that differs from the sent email only in the link', async () => {
			const result = await renderNotification({ type: 'magic-login-link', data: { loginUrl } }, 'en', 'send');

			const email = result.success ? result.data : null;
			const redactedUrl = 'https://login-link.invalid/redacted';
			expect(email?.logged?.html).toBe(email?.html?.replaceAll(hrefOf(loginUrl), hrefOf(redactedUrl)));
			expect(email?.logged?.text).toBe(email?.text.replaceAll(loginUrl, redactedUrl));
			for (const content of [email?.logged?.html, email?.logged?.text]) {
				expect(content).toContain(redactedUrl);
				expect(content).not.toContain('one-time-code');
				expect(content).not.toContain('auth.example.org');
				expect(content).not.toContain('ada%2540example.com');
			}
		});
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
		expect(html).toContain('<div style="background-color:#fdf6e8"><div style="background-image:radial-gradient(');
		expect(html).toContain('class="letter-logo-plate"');
	});

	test('fills the screen in iOS Mail instead of framing the letter', async () => {
		const result = await renderNotification({ type: 'newsletter-welcome-1', data: { firstName: 'Lea' } }, 'en', 'preview');

		const html = result.success ? result.data.html : null;
		expect(html).toContain('<meta name="viewport" content="width=device-width, initial-scale=1"/>');
		expect(html).toContain('body { margin: 0 !important; padding: 0 !important; width: 100% !important; }');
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
