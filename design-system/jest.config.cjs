module.exports = {
	preset: 'ts-jest',
	testEnvironment: 'node',
	testPathIgnorePatterns: ['\\.d\\.ts$', '\\.js$', '\\.spec\\.ts$', '<rootDir>/eslint-rules/'],
	// flakiness.io links each test to its line.
	testLocationInResults: true,
	reporters: [
		'default',
		['@flakiness/jest', { flakinessProject: 'Social-Income/public', outputFolder: 'flakiness-report/jest' }],
	],
};
