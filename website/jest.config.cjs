module.exports = {
	preset: 'ts-jest/presets/js-with-ts',
	// ESM-only dependencies (i18n, Markdown) that Jest cannot require untransformed.
	transformIgnorePatterns: [
		'/node_modules/(?!(@react-email|intl-messageformat|@formatjs|next-intl|use-intl|icu-minify|react-markdown|remark-.*|unified|bail|trough|devlop|is-plain-obj|vfile.*|unist-.*|mdast-.*|micromark.*|hast-.*|html-url-attributes|property-information|space-separated-tokens|comma-separated-tokens|decode-named-character-reference|character-entities.*|trim-lines|estree-util-.*|escape-string-regexp|fontkit|brotli|dfa|restructure|unicode-properties|unicode-trie|linebreak)/)',
	],
	// @react-email/render loads react-dom/server with import(), which Jest's CommonJS runtime only runs compiled.
	transform: { '@react-email/.+\\.cjs$': 'ts-jest' },
	testEnvironment: 'node',
	testPathIgnorePatterns: ['\\.d\\.ts$', '\\.js$'],
	testTimeout: 60000,
	setupFiles: ['dotenv/config'],
	// flakiness.io links each test to its line. Only CI uploads there; local runs keep the default reporter.
	testLocationInResults: true,
	reporters: [
		'default',
		...(process.env.CI
			? [['@flakiness/jest', { flakinessProject: 'Social-Income/public', outputFolder: 'flakiness-report/jest' }]]
			: []),
	],
	moduleNameMapper: {
		'^@/(.*)$': '<rootDir>/src/$1',
		// The node entry reads its data via import.meta.url, which Jest cannot run as CommonJS.
		// v8 exposes only an `import` export condition, which Jest's CommonJS resolver does not match.
		'^@storyblok/react$': '<rootDir>/../node_modules/@storyblok/react/dist/index.mjs',
		'^#binary-trie$': '<rootDir>/../node_modules/unicode-properties/binaryTrie.browser.js',
	},
};
