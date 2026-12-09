module.exports = {
	preset: 'ts-jest',
	testEnvironment: 'node',
	testPathIgnorePatterns: ['\\.d\\.ts$', '\\.js$', '\\.spec\\.ts$', '<rootDir>/eslint-rules/'],
	// flakiness.io links each test to its line. It uploads only with credentials: CI's GitHub OIDC (id-token: write).
	testLocationInResults: true,
	// A folder of its own: each flakiness.io reporter deletes its output folder first, and Playwright's runs here too
	reporters: [
		'default',
		['@flakiness/jest', { flakinessProject: 'Social-Income/public', outputFolder: 'flakiness-report/jest' }],
	],
};
