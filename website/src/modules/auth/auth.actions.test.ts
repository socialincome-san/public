import { resultFail, resultOk } from '@/lib/result';
import { createSessionAction, logoutAction, sendLoginLinkAction } from './auth.actions';

const mockCookies = jest.fn();
const mockSetCookie = jest.fn();
const mockCreateSessionCookie = jest.fn();
const mockHeaders = jest.fn();
const mockSendLoginLink = jest.fn();

jest.mock('next/headers', () => ({
	cookies: (...args: unknown[]): unknown => mockCookies(...args),
	headers: (): unknown => mockHeaders(),
}));

jest.mock('@/modules/auth/session.service', () => ({
	getCurrentSessions: jest.fn(),
	getCurrentUser: jest.fn(),
	getSessionByType: jest.fn(),
}));

jest.mock('./auth.service', () => ({
	createSessionCookie: (...args: unknown[]): unknown => mockCreateSessionCookie(...args),
}));

jest.mock('./login-link.service', () => ({
	sendLoginLink: (...args: unknown[]): unknown => mockSendLoginLink(...args),
}));

const originalBaseUrl = process.env.BASE_URL;

beforeEach(() => {
	jest.clearAllMocks();
	mockCookies.mockResolvedValue({ set: mockSetCookie });
	mockHeaders.mockResolvedValue(new Headers({ origin: 'https://staging.example.org' }));
	mockSendLoginLink.mockResolvedValue(resultOk(undefined));
});

afterEach(() => {
	process.env.BASE_URL = originalBaseUrl;
});

test('creates a session and sets the HTTP cookie at the action boundary', async () => {
	mockCreateSessionCookie.mockResolvedValue(
		resultOk({
			value: 'session-cookie',
			maxAge: 7 * 24 * 60 * 60,
		}),
	);

	expect(await createSessionAction('id-token')).toEqual(resultOk(true));
	expect(mockCreateSessionCookie).toHaveBeenCalledWith('id-token');
	expect(mockSetCookie).toHaveBeenCalledWith({
		name: 'session',
		value: 'session-cookie',
		httpOnly: true,
		secure: false,
		sameSite: 'lax',
		path: '/',
		maxAge: 7 * 24 * 60 * 60,
	});
});

test('logout clears the HTTP cookie at the action boundary', async () => {
	expect(await logoutAction()).toEqual(resultOk(true));
	expect(mockSetCookie).toHaveBeenCalledWith({
		name: 'session',
		value: '',
		httpOnly: true,
		secure: false,
		sameSite: 'lax',
		path: '/',
		maxAge: 0,
	});
});

describe('sendLoginLinkAction', () => {
	const request = { email: ' ada@example.com ', websiteBasePath: '/de/chf', claimIds: ['Ab12Cd34'] };

	test('sends the link for the site the request came from', async () => {
		expect(await sendLoginLinkAction({ ...request, returnTo: '/de/chf/donate' })).toEqual(resultOk(undefined));
		expect(mockSendLoginLink).toHaveBeenCalledWith(
			{
				email: 'ada@example.com',
				websiteBasePath: { lang: 'de', currency: 'CHF' },
				claimIds: ['Ab12Cd34'],
				returnTo: '/de/chf/donate',
			},
			'https://staging.example.org',
		);
	});

	test('falls back to the configured site when the request has no origin', async () => {
		mockHeaders.mockResolvedValue(new Headers());
		process.env.BASE_URL = 'https://socialincome.org';

		await sendLoginLinkAction(request);

		expect(mockSendLoginLink).toHaveBeenCalledWith(expect.anything(), 'https://socialincome.org');
	});

	test.each([
		['an invalid email address', { email: 'ada' }],
		['a base path without currency', { websiteBasePath: '/de' }],
		['an unknown language', { websiteBasePath: '/xx/chf' }],
		['a base path with more segments', { websiteBasePath: '/de/chf/auth' }],
		['a base path on another host', { websiteBasePath: '//evil.example/chf' }],
		['a return path on another site', { returnTo: 'https://evil.example/' }],
		['claim ids that are no list', { claimIds: 'Ab12Cd34' }],
	])('rejects %s', async (_case, overrides) => {
		expect(await sendLoginLinkAction({ ...request, ...overrides })).toEqual(resultFail('invalid-login-link-request'));
		expect(mockSendLoginLink).not.toHaveBeenCalled();
	});
});
