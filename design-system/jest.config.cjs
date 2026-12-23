module.exports = {
	preset: 'ts-jest',
	testEnvironment: 'node',
	testPathIgnorePatterns: ['\\.d\\.ts$', '\\.js$', '\\.spec\\.ts$', '<rootDir>/eslint-rules/'],
	// flakiness.io links each test to its line. Only CI uploads there; local runs keep the default reporter.
	testLocationInResults: true,
	reporters: [
		'default',
		...(process.env.CI
			? [['@flakiness/jest', { flakinessProject: 'Social-Income/public', outputFolder: 'flakiness-report/jest' }]]
			: []),
	],
};
