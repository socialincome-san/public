const journalOverviewStory = {
	uuid: 'e2e-journal-overview',
	slug: 'journal',
	full_slug: 'pages/journal/journal',
	name: 'Journal',
	content: {
		component: 'journalOverview',
		_uid: 'e2e-journal-overview-content',
		metaTitle: 'Journal',
		metaDescription: 'E2E fixture for the journal overview page.',
		content: [
			{
				component: 'pageIntro',
				_uid: 'e2e-journal-overview-intro',
				title: 'Journal',
				description: 'Deterministic journal overview for Playwright.',
				marginTop: 'none',
				marginBottom: 'md',
			},
			{
				component: 'journalArticleTypeFilter',
				_uid: 'e2e-journal-overview-type-filter',
			},
			{
				component: 'journalArticleList',
				_uid: 'e2e-journal-overview-article-list',
			},
		],
	},
};

export default journalOverviewStory;
