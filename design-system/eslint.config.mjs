import { config } from '@smartive/eslint-config';
import reactPlugin from 'eslint-plugin-react';
import tseslint from 'typescript-eslint';
import designTokensPlugin from './eslint-rules/no-arbitrary-design-values.mjs';
import classNamePlugin from './eslint-rules/no-class-name-prop.mjs';
import designSystemPlugin from './eslint-rules/no-package-escape.mjs';

export default [
	{
		ignores: [
			'eslint.config.mjs',
			'eslint-rules/**',
			'prettier.config.cjs',
			'jest.config.cjs',
			'knip.config.ts',
			'storybook-static/**',
			'playwright-report/**',
			'test-results/**',
		],
	},
	...config('react'),
	{
		// Inline comments could switch rules off, so there are no exceptions.
		linterOptions: { noInlineConfig: true },
		rules: {
			'@typescript-eslint/no-unsafe-type-assertion': 'error',
		},
	},
	{
		plugins: {
			'@typescript-eslint': tseslint.plugin,
			react: reactPlugin,
			'design-system': designSystemPlugin,
			'class-name': classNamePlugin,
			'design-tokens': designTokensPlugin,
		},
		rules: {
			'@smartive-eslint/forbid-component-props': ['error', { forbid: ['style'] }],
			'design-system/no-package-escape': 'error',
			'class-name/no-class-name-prop': 'error',
			'design-tokens/no-arbitrary-design-values': 'error',
		},
		settings: {
			react: {
				version: 'detect',
			},
		},
	},
];
