const layoutStory = {
	uuid: 'e2e-layout',
	slug: 'layout',
	full_slug: 'globals/layout',
	name: 'Layout',
	content: {
		component: 'layout',
		_uid: 'e2e-layout-content',
		footerMenu: [],
		copyrightNotice: '© Social Income',
		// Only on EUR pages, which no other test opens, so their screenshots show the site without it.
		// The window is open at the fixed time of .env.test.
		announcementEnabled: true,
		announcementText: {
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'Deterministic announcement for Playwright: ', marks: [{ type: 'bold' }] },
						{
							type: 'text',
							text: 'donations before 31 December count for this tax year and reach people in need. ',
						},
						{
							type: 'text',
							text: 'See the program',
							marks: [
								{
									type: 'link',
									attrs: {
										href: '/en/pages/programs/skills-program',
										linktype: 'story',
										target: null,
										anchor: null,
										uuid: null,
									},
								},
							],
						},
					],
				},
			],
		},
		announcementButtonLabel: 'Donate now',
		announcementButtonAction: 'donate',
		announcementStyle: 'urgent',
		announcementStart: '2025-01-01 12:00',
		announcementEnd: '2025-01-02 12:00',
		announcementCurrencies: ['EUR'],
		announcementDismissible: true,
	},
};

export default layoutStory;
