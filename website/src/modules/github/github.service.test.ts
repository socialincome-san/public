import { getOpenSourceContributors, getOpenSourceIssues, getPullRequestContributions } from './github.service';

describe('getOpenSourceContributors', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	it('excludes bots from the public contributor list', async () => {
		jest.spyOn(global, 'fetch').mockResolvedValue(
			new Response(
				JSON.stringify([
					{
						id: 29_139_614,
						login: 'renovate[bot]',
						avatar_url: 'https://avatars.githubusercontent.com/u/29139614',
						contributions: 356,
					},
					{
						id: 49_699_333,
						login: 'dependabot[bot]',
						avatar_url: 'https://avatars.githubusercontent.com/u/49699333',
						contributions: 42,
					},
					{
						id: 35_613_825,
						login: 'vercel[bot]',
						avatar_url: 'https://avatars.githubusercontent.com/in/8329',
						contributions: 3,
					},
					{
						id: 198_982_749,
						login: 'Copilot',
						avatar_url: 'https://avatars.githubusercontent.com/u/198982749',
						contributions: 12,
					},
					{
						id: 37_732_078,
						login: 'human-contributor',
						avatar_url: 'https://avatars.githubusercontent.com/u/37732078',
						contributions: 301,
					},
				]),
				{ status: 200, headers: { 'Content-Type': 'application/json' } },
			),
		);

		const result = await getOpenSourceContributors();

		expect(result).toEqual({
			success: true,
			status: undefined,
			data: [
				{
					id: 37_732_078,
					name: 'human-contributor',
					commits: 301,
					avatarUrl: 'https://avatars.githubusercontent.com/u/37732078',
				},
			],
		});
	});
});

describe('getPullRequestContributions', () => {
	const pullRequest = (number: number) => ({
		number,
		title: `Pull request ${number}`,
		url: `https://github.com/socialincome-san/public/pull/${number}`,
	});
	const graphqlResponse = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
	const emptySearch = { issueCount: 0, nodes: [] };

	beforeEach(() => {
		process.env.GITHUB_PAT = 'test-token';
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		jest.spyOn(console, 'warn').mockImplementation(() => undefined);
	});

	afterEach(() => {
		delete process.env.GITHUB_PAT;
		jest.restoreAllMocks();
	});

	it('merges written and reviewed pull requests, newest first, and totals both searches', async () => {
		const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue(
			graphqlResponse({
				data: {
					authored: { issueCount: 301, nodes: [pullRequest(3), { ...pullRequest(1), title: ' Pull request 1 ' }] },
					// GitHub leaves out a result it cannot resolve
					reviewed: { issueCount: 40, nodes: [pullRequest(9), null, {}, pullRequest(2)] },
				},
			}),
		);

		const result = await getPullRequestContributions(' Ada-Lovelace ');

		expect(result).toEqual({
			success: true,
			status: undefined,
			data: {
				total: 341,
				items: [
					{ ...pullRequest(9), role: 'reviewer' },
					{ ...pullRequest(3), role: 'author' },
					{ ...pullRequest(2), role: 'reviewer' },
					{ ...pullRequest(1), role: 'author' },
				],
			},
		});
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		const [url, init] = fetchSpy.mock.calls[0];
		expect(url).toBe('https://api.github.com/graphql');
		expect(new Headers(init?.headers).get('authorization')).toBe('Bearer test-token');
		const sent: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
		expect(sent).toMatchObject({
			variables: {
				authored: 'repo:socialincome-san/public is:pr is:merged author:ada-lovelace sort:created-desc',
				reviewed:
					'repo:socialincome-san/public is:pr is:merged reviewed-by:ada-lovelace -author:ada-lovelace -author:app/renovate -author:app/dependabot sort:created-desc',
				first: 100,
			},
		});
	});

	it('lists the latest hundred of all pull requests', async () => {
		const numbers = Array.from({ length: 100 }, (_, index) => index + 1);
		jest.spyOn(global, 'fetch').mockResolvedValue(
			graphqlResponse({
				data: {
					authored: { issueCount: 250, nodes: numbers.map((number) => pullRequest(number * 2)) },
					reviewed: { issueCount: 180, nodes: numbers.map((number) => pullRequest(number * 2 - 1)) },
				},
			}),
		);

		const result = await getPullRequestContributions('ada-lovelace');

		expect(result.success && result.data.total).toBe(430);
		expect(result.success && result.data.items.map((item) => item.number)).toEqual(
			Array.from({ length: 100 }, (_, index) => 200 - index),
		);
	});

	it('returns an empty list for a name without pull requests', async () => {
		jest
			.spyOn(global, 'fetch')
			.mockResolvedValue(graphqlResponse({ data: { authored: emptySearch, reviewed: emptySearch } }));

		expect(await getPullRequestContributions('ada-lovelace')).toMatchObject({
			success: true,
			data: { total: 0, items: [] },
		});
	});

	it('does not ask GitHub without a token', async () => {
		delete process.env.GITHUB_PAT;
		const fetchSpy = jest.spyOn(global, 'fetch');

		expect((await getPullRequestContributions('ada-lovelace')).success).toBe(false);
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it.each(['ada author:someone-else', 'ada"', '-ada', 'a'.repeat(40), ''])(
		'rejects "%s", which is no GitHub username',
		async (username) => {
			const fetchSpy = jest.spyOn(global, 'fetch');

			expect((await getPullRequestContributions(username)).success).toBe(false);
			expect(fetchSpy).not.toHaveBeenCalled();
		},
	);

	it.each([
		['GitHub limits the requests', () => Promise.resolve(new Response('rate limit', { status: 429 }))],
		['the token is rejected', () => Promise.resolve(new Response('Bad credentials', { status: 401 }))],
		[
			'GitHub reports an error with status 200',
			() => Promise.resolve(graphqlResponse({ data: { authored: emptySearch, reviewed: emptySearch }, errors: [{}] })),
		],
		['GitHub answers without data', () => Promise.resolve(graphqlResponse({ data: null }))],
		['the answer has another shape', () => Promise.resolve(graphqlResponse({ data: { authored: emptySearch } }))],
		['the answer is no JSON', () => Promise.resolve(new Response('<html>', { status: 200 }))],
		['the request fails or times out', () => Promise.reject(new Error('timeout'))],
	])('fails without throwing when %s', async (_case, respond) => {
		jest.spyOn(global, 'fetch').mockImplementation(respond);

		expect((await getPullRequestContributions('ada-lovelace')).success).toBe(false);
	});
});

describe('getOpenSourceIssues', () => {
	afterEach(() => {
		jest.restoreAllMocks();
	});

	const issue = (id: number, extra: Record<string, unknown> = {}) => ({
		id,
		html_url: `https://github.com/socialincome-san/public/issues/${id}`,
		title: `Issue ${id}`,
		labels: [{ name: 'Good first issue' }],
		...extra,
	});

	it('lists open issues and counts the completed ones per featured label', async () => {
		jest.spyOn(global, 'fetch').mockImplementation((input) => {
			const url = typeof input === 'string' ? input : '';
			const issues = url.includes('state=open')
				? [issue(1), issue(2, { pull_request: {} })]
				: url.includes('labels=good%20first%20issue')
					? [
							issue(3, { state_reason: 'completed' }),
							issue(4, { state_reason: 'not_planned' }),
							issue(5, { state_reason: 'completed', pull_request: {} }),
						]
					: [];

			return Promise.resolve(
				new Response(JSON.stringify(issues), { status: 200, headers: { 'Content-Type': 'application/json' } }),
			);
		});

		const result = await getOpenSourceIssues();

		expect(result).toEqual({
			success: true,
			status: undefined,
			data: {
				issues: [
					{
						id: 1,
						url: 'https://github.com/socialincome-san/public/issues/1',
						title: 'Issue 1',
						labels: ['Good first issue'],
					},
				],
				completedCounts: { 'good first issue': 1, 'help wanted': 0 },
			},
		});
	});

	it('keeps the open issues when a count fails', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		jest.spyOn(global, 'fetch').mockImplementation((input) => {
			const url = typeof input === 'string' ? input : '';
			if (url.includes('labels=help%20wanted')) {
				return Promise.resolve(new Response('Server error', { status: 500 }));
			}

			return Promise.resolve(
				new Response(JSON.stringify(url.includes('state=open') ? [issue(1)] : [issue(3, { state_reason: 'completed' })]), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				}),
			);
		});

		const result = await getOpenSourceIssues();

		expect(result).toMatchObject({
			success: true,
			data: { issues: [{ id: 1 }], completedCounts: { 'good first issue': 1, 'help wanted': null } },
		});
	});
});
