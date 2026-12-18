import { resultFail, resultOk } from '@/lib/result';
import { sendLoginLinkSchema } from './auth.schemas';
import { sendLoginLink } from './login-link.service';

const mockGenerateFirebaseSignInLink = jest.fn<Promise<unknown>, [string, string]>();
const mockIsFirebaseAuthEmulated = jest.fn();
const mockCountRecentNotifications = jest.fn();
const mockSendNotification = jest.fn();
const mockSendSlackAlert = jest.fn<void, [string, Record<string, unknown>?]>();

jest.mock('@/integrations/firebase/firebase-auth.integration', () => ({
	generateFirebaseSignInLink: (email: string, continueUrl: string): unknown =>
		mockGenerateFirebaseSignInLink(email, continueUrl),
	isFirebaseAuthEmulated: (): unknown => mockIsFirebaseAuthEmulated(),
}));

jest.mock('@/modules/mail/mail.service', () => ({
	countRecentNotifications: (...args: unknown[]): unknown => mockCountRecentNotifications(...args),
	sendNotification: (...args: unknown[]): unknown => mockSendNotification(...args),
}));

jest.mock('@/lib/utils/slack-alert', () => ({
	sendSlackAlert: (message: string, context?: Record<string, unknown>): void => mockSendSlackAlert(message, context),
}));

const origin = 'https://socialincome.org';
const loginUrl = 'https://auth.example.org/__/auth/action?mode=signIn&oobCode=one-time-code';
const input = (overrides: Record<string, unknown> = {}) =>
	sendLoginLinkSchema.parse({ email: 'ada@example.com', websiteBasePath: '/de/chf', claimIds: [], ...overrides });

const consoleSpies = () =>
	(['info', 'warn', 'error'] as const).map((level) => jest.spyOn(console, level).mockImplementation(() => undefined));

beforeEach(() => {
	jest.clearAllMocks();
	mockCountRecentNotifications.mockResolvedValue(resultOk(0));
	mockGenerateFirebaseSignInLink.mockResolvedValue(resultOk(loginUrl));
	mockIsFirebaseAuthEmulated.mockReturnValue(false);
	mockSendNotification.mockResolvedValue(resultOk({ sent: 1, skipped: 0 }));
});

afterEach(() => {
	jest.restoreAllMocks();
	jest.useRealTimers();
});

test('sends a link that leads back to the page it was requested on, in its language', async () => {
	expect(await sendLoginLink(input(), origin)).toEqual(resultOk(undefined));

	expect(mockGenerateFirebaseSignInLink).toHaveBeenCalledWith(
		'ada@example.com',
		'https://socialincome.org/de/chf/auth/confirm-login?email=ada%40example.com',
	);
	expect(mockSendNotification).toHaveBeenCalledWith({
		type: 'magic-login-link',
		data: { loginUrl },
		to: { email: 'ada@example.com', language: 'de' },
	});
	expect(mockSendSlackAlert).not.toHaveBeenCalled();
});

test('keeps the return path and the pending campaigns in the link', async () => {
	await sendLoginLink(
		input({ returnTo: '/de/chf/donate?amount=50&step=contact', claimIds: ['Ab12Cd34', 'Xy98Zk76', 'Ab12Cd34'] }),
		origin,
	);

	const continueUrl = new URL(mockGenerateFirebaseSignInLink.mock.calls[0]?.[1] ?? '');
	expect(continueUrl.origin + continueUrl.pathname).toBe('https://socialincome.org/de/chf/auth/confirm-login');
	expect(continueUrl.searchParams.get('email')).toBe('ada@example.com');
	expect(continueUrl.searchParams.get('returnTo')).toBe('/de/chf/donate?amount=50&step=contact');
	expect(continueUrl.searchParams.get('campaigns')).toBe('Ab12Cd34,Xy98Zk76');
});

test('writes in English to someone on a Krio page, which the emails are not translated into', async () => {
	await sendLoginLink(input({ websiteBasePath: '/kri/usd' }), origin);

	expect(mockGenerateFirebaseSignInLink).toHaveBeenCalledWith(
		'ada@example.com',
		'https://socialincome.org/kri/usd/auth/confirm-login?email=ada%40example.com',
	);
	expect(mockSendNotification).toHaveBeenCalledWith(
		expect.objectContaining({ to: { email: 'ada@example.com', language: 'en' } }),
	);
});

test('counts the login links of the last 15 minutes to the address', async () => {
	jest.useFakeTimers().setSystemTime(new Date('2026-12-18T10:15:00.000Z'));

	await sendLoginLink(input(), origin);

	expect(mockCountRecentNotifications).toHaveBeenCalledWith(
		'magic-login-link',
		'ada@example.com',
		new Date('2026-12-18T10:00:00.000Z'),
	);
});

test('reports success above the limit without creating or sending a link', async () => {
	consoleSpies();
	mockCountRecentNotifications.mockResolvedValue(resultOk(3));

	expect(await sendLoginLink(input(), origin)).toEqual(resultOk(undefined));
	expect(mockGenerateFirebaseSignInLink).not.toHaveBeenCalled();
	expect(mockSendNotification).not.toHaveBeenCalled();
	expect(mockSendSlackAlert).not.toHaveBeenCalled();
});

test('sends nothing when the limit cannot be checked', async () => {
	mockCountRecentNotifications.mockResolvedValue(resultFail('Could not count sent emails'));

	expect(await sendLoginLink(input(), origin)).toEqual(resultFail('Could not count sent emails'));
	expect(mockGenerateFirebaseSignInLink).not.toHaveBeenCalled();
});

test('fails without an email and alerts when Firebase creates no link', async () => {
	mockGenerateFirebaseSignInLink.mockResolvedValue(resultFail('Could not generate sign-in link'));

	expect(await sendLoginLink(input(), origin)).toEqual(resultFail('Could not generate sign-in link'));
	expect(mockSendNotification).not.toHaveBeenCalled();
	expect(mockSendSlackAlert).toHaveBeenCalledWith('Could not create a login link', {
		error: 'Could not generate sign-in link',
	});
});

test('fails and alerts when the email could not be sent, without logging the link', async () => {
	const spies = consoleSpies();
	mockSendNotification.mockResolvedValue(resultFail('Could not send notification'));

	expect(await sendLoginLink(input(), origin)).toEqual(resultFail('Could not send notification'));
	expect(mockSendSlackAlert).toHaveBeenCalledWith('Could not send a login link email', {
		error: 'Could not send notification',
	});
	const logged = [...spies.flatMap((spy) => spy.mock.calls), ...mockSendSlackAlert.mock.calls];
	expect(JSON.stringify(logged)).not.toContain('one-time-code');
	expect(JSON.stringify(logged)).not.toContain('ada@example.com');
});
test('fails without throwing when the origin is no URL', async () => {
	consoleSpies();

	expect(await sendLoginLink(input(), 'not a url')).toEqual(resultFail('Could not send login link'));
	expect(mockGenerateFirebaseSignInLink).not.toHaveBeenCalled();
});

test('logs the link of the local emulator instead of sending it', async () => {
	const [info] = consoleSpies();
	mockIsFirebaseAuthEmulated.mockReturnValue(true);

	expect(await sendLoginLink(input(), 'http://localhost:3000')).toEqual(resultOk(undefined));
	expect(info).toHaveBeenCalledWith(expect.any(String), { email: 'ada@example.com', link: loginUrl });
	expect(mockSendNotification).not.toHaveBeenCalled();
});
