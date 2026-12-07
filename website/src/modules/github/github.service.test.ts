import { getOpenSourceContributors, getOpenSourceIssues } from './github.service';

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
