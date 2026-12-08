import { getReturnPathFromLoginUrl } from './login-return-path';

describe('getReturnPathFromLoginUrl', () => {
	test('reads the return path from the login URL', () => {
		expect(
			getReturnPathFromLoginUrl('https://socialincome.org/en/chf/auth/finish-login?returnTo=%2Fen%2Fchf%2Fcampaigns%2Fx'),
		).toBe('/en/chf/campaigns/x');
	});

	test('reads the return path from a wrapped continue URL', () => {
		const continueUrl = 'https://socialincome.org/en/chf/auth/confirm-login?email=a%40b.ch&returnTo=%2Fen%2Fchf';

		expect(
			getReturnPathFromLoginUrl(
				`https://socialincome.org/en/chf/auth/finish-login?continueUrl=${encodeURIComponent(continueUrl)}`,
			),
		).toBe('/en/chf');
	});

	test.each(['https://evil.example/', '//evil.example/', '/\\evil.example/', '/\t/evil.example/', 'campaigns/x'])(
		'ignores %s, which is not a same-site path',
		(returnTo) => {
			expect(
				getReturnPathFromLoginUrl(
					`https://socialincome.org/en/chf/auth/finish-login?returnTo=${encodeURIComponent(returnTo)}`,
				),
			).toBeNull();
		},
	);

	test('returns null for a malformed continue URL instead of throwing', () => {
		expect(getReturnPathFromLoginUrl('https://socialincome.org/en/chf/auth/finish-login?continueUrl=not-a-url')).toBeNull();
	});

	test('returns null without a return path', () => {
		expect(getReturnPathFromLoginUrl('https://socialincome.org/en/chf/auth/finish-login?email=a%40b.ch')).toBeNull();
	});
});
