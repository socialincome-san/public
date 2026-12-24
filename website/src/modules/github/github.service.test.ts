import {
	getOpenSourceContributors,
	getOpenSourceIssues,
	getOpenSourceStats,
	getPullRequestContributions,
} from './github.service';

describe('getOpenSourceStats', () => {
	const NOW = '2026-06-15T12:00:00.000Z';
	const daysAgo = (days: number) => new Date(Date.parse(NOW) - days * 24 * 60 * 60 * 1000).toISOString();
	const commit = (days: number, sha = `${days}`) => ({ sha, commit: { committer: { date: daysAgo(days) } } });
	const fixedTime = process.env.NEXT_PUBLIC_FIXED_TIME;

	let requested: string[] = [];

	beforeEach(() => {
		process.env.NEXT_PUBLIC_FIXED_TIME = NOW;
		requested = [];
	});

	afterEach(() => {
		if (fixedTime === undefined) {
			delete process.env.NEXT_PUBLIC_FIXED_TIME;
		} else {
			process.env.NEXT_PUBLIC_FIXED_TIME = fixedTime;
		}
		jest.restoreAllMocks();
	});

	const mockGithub = (answer: (path: string) => { data: unknown; link?: string } | undefined) =>
		jest.spyOn(global, 'fetch').mockImplementation((input, init) => {
			const path =
				typeof input === 'string' ? input.replace('https://api.github.com/repos/socialincome-san/public', '') : '';
			requested.push(path);
			const response = answer(path);
			if (!response) {
				return Promise.resolve(new Response('Server error', { status: 500 }));
			}
			// Like GitHub: without the star media type the stargazers come without the time they starred
			if (
				path.startsWith('/stargazers') &&
				new Headers(init?.headers).get('accept') !== 'application/vnd.github.star+json'
			) {
				return Promise.resolve(new Response(JSON.stringify([{ login: 'ada' }]), { status: 200 }));
			}

			return Promise.resolve(
				new Response(JSON.stringify(response.data), {
					status: 200,
					headers: { 'Content-Type': 'application/json', ...(response.link ? { link: response.link } : {}) },
				}),
			);
		});

	const answers = (path: string) => {
		if (path === '') {
			return { data: { stargazers_count: 150, forks_count: 71 } };
		}
		if (path === '/commits?per_page=1') {
			return {
				data: [commit(0)],
				link: '<https://api.github.com/repositories/1/commits?per_page=1&page=2>; rel="next", <https://api.github.com/repositories/1/commits?per_page=1&page=2719>; rel="last"',
			};
		}
		if (path.startsWith('/commits?since=')) {
			return {
				data: path.endsWith('&page=1')
					? Array.from({ length: 100 }, (_, index) => commit(1, `page-1-${index}`))
					: // The first one repeats page 1, the last one is from the first requested day, but from before the period
						[commit(1, 'page-1-99'), commit(10), commit(363), commit(364.4)],
			};
		}
		if (path.startsWith('/stargazers')) {
			return {
				data: path.endsWith('&page=2')
					? [{ starred_at: daysAgo(200) }, { starred_at: daysAgo(5) }]
					: [{ starred_at: daysAgo(900) }, { starred_at: daysAgo(300) }],
				link: path.endsWith('&page=1')
					? '<https://api.github.com/repositories/1/stargazers?per_page=100&page=2>; rel="next", <https://api.github.com/repositories/1/stargazers?per_page=100&page=2>; rel="last"'
					: undefined,
			};
		}
		if (path.startsWith('/forks')) {
			return {
				data: [
					{ created_at: daysAgo(-3) },
					{ created_at: daysAgo(2) },
					{ created_at: daysAgo(40) },
					{ created_at: daysAgo(400) },
				],
			};
		}

		return undefined;
	};

	it('returns the totals and what the last 52 weeks added', async () => {
		mockGithub(answers);

		const result = await getOpenSourceStats();

		const weeklyCommits = Array.from({ length: 52 }, () => 0);
		weeklyCommits[0] = 1;
		weeklyCommits[50] = 1;
		weeklyCommits[51] = 100;
		expect(result).toEqual({
			success: true,
			status: undefined,
			data: {
				totalCommits: 2719,
				totalStars: 150,
				totalForks: 71,
				recent: {
					since: daysAgo(364),
					until: NOW,
					weeklyCommits,
					// Not the star from before the period, and not the fork from after a pinned clock
					stars: 3,
					forks: 2,
				},
			},
		});

		// All pages of the period, not only the first 30 commits, and in whole days, so the requests repeat all day
		expect(requested.filter((path) => path.startsWith('/commits?since='))).toEqual([
			'/commits?since=2025-06-16T00:00:00.000Z&until=2026-06-16T00:00:00.000Z&per_page=100&page=1',
			'/commits?since=2025-06-16T00:00:00.000Z&until=2026-06-16T00:00:00.000Z&per_page=100&page=2',
		]);
		// The first page names the last one, and is not requested again when the count gets back to it
		expect(requested.filter((path) => path.startsWith('/stargazers'))).toEqual([
			'/stargazers?per_page=100&page=1',
			'/stargazers?per_page=100&page=2',
		]);
	});

	it('counts new stars on a page the total of the repository does not know yet', async () => {
		mockGithub((path) => (path === '' ? { data: { stargazers_count: 100, forks_count: 71 } } : answers(path)));

		expect(await getOpenSourceStats()).toMatchObject({ success: true, data: { recent: { stars: 3 } } });
	});

	it('counts a repository whose commits fit on one page', async () => {
		mockGithub((path) => (path === '/commits?per_page=1' ? { data: [commit(0)] } : answers(path)));

		expect(await getOpenSourceStats()).toMatchObject({ success: true, data: { totalCommits: 1 } });
	});

	it('leaves the new stars out when GitHub does not list the stargazers', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGithub((path) => (path.startsWith('/stargazers') ? undefined : answers(path)));

		expect(await getOpenSourceStats()).toMatchObject({
			success: true,
			data: { totalStars: 150, recent: { stars: null, forks: 2 } },
		});
	});

	it('leaves the new stars out when GitHub does not answer in time', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		jest.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
			const controller = new AbortController();
			setTimeout(() => controller.abort(), 10);

			return controller.signal;
		});
		const fetchSpy = mockGithub(answers);
		const answerInTime = fetchSpy.getMockImplementation();
		fetchSpy.mockImplementation((input, init) =>
			answerInTime && !(typeof input === 'string' && input.includes('/stargazers'))
				? answerInTime(input, init)
				: new Promise((_, reject) => {
						init?.signal?.addEventListener('abort', () => reject(new Error('Timed out')));
					}),
		);

		expect(await getOpenSourceStats()).toMatchObject({
			success: true,
			data: { totalStars: 150, recent: { stars: null, forks: 2 } },
		});
	});

	it('fails when one of the numbers is missing', async () => {
		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGithub((path) => (path.startsWith('/forks') ? undefined : answers(path)));

		expect(await getOpenSourceStats()).toEqual({ success: false, error: 'GitHub API request failed', status: undefined });
	});
});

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
