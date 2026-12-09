import { config } from '@smartive/eslint-config';
import designTokensPlugin from '@socialincome/design-system/eslint-rules/no-arbitrary-design-values';
import classNamePlugin from '@socialincome/design-system/eslint-rules/no-class-name-prop';
import reactPlugin from 'eslint-plugin-react';
import tseslint from 'typescript-eslint';
import backendArchitecturePlugin from './eslint-rules/backend-architecture.mjs';

const smartiveNextConfig = config('nextjs');

const prismaClientImportPaths = [
	{
		name: '@/generated/prisma/client',
		message: 'Only repositories may import Prisma client types.',
	},
	{
		name: '@/lib/database/prisma',
		message: 'Only repositories may access the Prisma client.',
	},
];

const providerSdkImportPaths = [
	{
		name: 'firebase-admin',
		message: 'Call Firebase through src/integrations instead of importing the SDK directly.',
	},
	{
		name: 'firebase-admin/auth',
		message: 'Call Firebase through src/integrations instead of importing the SDK directly.',
	},
	{
		name: 'firebase-admin/app',
		message: 'Call Firebase through src/integrations instead of importing the SDK directly.',
	},
	{
		name: 'twilio',
		message: 'Call Twilio through src/integrations instead of importing the SDK directly.',
	},
	{
		name: 'stripe',
		message: 'Call Stripe through src/integrations instead of importing the SDK directly.',
	},
	{
		name: '@sendgrid/mail',
		message: 'Call SendGrid through src/integrations instead of importing the SDK directly.',
	},
	{
		name: '@sendgrid/client',
		message: 'Call SendGrid through src/integrations instead of importing the SDK directly.',
	},
];

const providerSdkImportPatterns = [
	{
		group: ['firebase-admin/**', '@sendgrid/**'],
		message: 'Call provider SDKs through src/integrations instead of importing them directly.',
	},
];

const moduleSyntaxSelectors = [
	{
		selector: 'FunctionDeclaration',
		message: 'Modules and integrations use arrow functions assigned to const.',
	},
	{
		selector: 'ClassDeclaration',
		message: 'Modules and integrations use functions instead of classes.',
	},
	{
		selector: 'ExportDefaultDeclaration',
		message: 'Modules and integrations use named exports.',
	},
	{
		selector: 'TSTypeAssertion',
		message: 'Avoid type assertions in modules and integrations. Prefer type guards or explicit typing.',
	},
	{
		selector: 'TSAsExpression:not([typeAnnotation.typeName.name="const"])',
		message: 'Avoid type assertions in modules and integrations. Prefer type guards or `as const`.',
	},
	{
		selector: 'TSNonNullExpression',
		message: 'Avoid non-null assertions in modules and integrations.',
	},
];

// Models whose writes are audited. Only *.repository.write.ts may write
// them, each write through auditedWrite (src/lib/audit/README.md).
const auditedModels = [
	'recipient',
	'payout',
	'contributor',
	'contribution',
	'subscription',
	'donationCertificate',
	'localPartner',
	'campaign',
	'survey',
	'expense',
	'country',
	'focus',
	'mobileMoneyProvider',
	'program',
	'user',
	'organization',
];

const auditedModelWriteSelector = {
	selector: `CallExpression[callee.object.property.name=/^(${auditedModels.join('|')})$/][callee.property.name=/^(create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert|delete|deleteMany)$/]`,
	message: 'This model is audited. Write it in a *.repository.write.ts through auditedWrite.',
};

const repositoryIncludeSelector = {
	selector: 'Property[key.name="include"], Property[key.value="include"]',
	message: 'Repositories must use explicit select instead of include.',
};

const moduleSyntaxRules = {
	'no-restricted-syntax': ['error', ...moduleSyntaxSelectors],
	'@typescript-eslint/no-explicit-any': 'error',
	'@typescript-eslint/ban-ts-comment': [
		'error',
		{
			'ts-expect-error': true,
			'ts-ignore': true,
			'ts-nocheck': true,
			'ts-check': false,
		},
	],
};

export default [
	{
		ignores: ['eslint.config.mjs', 'eslint-rules/**', 'prettier.config.cjs', 'src/generated/**', '**/playwright-report/**'],
	},
	...smartiveNextConfig,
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
			'backend-architecture': backendArchitecturePlugin,
			'class-name': classNamePlugin,
			'design-tokens': designTokensPlugin,
		},
		rules: {
			'@smartive-eslint/forbid-component-props': [
				'error',
				{ forbid: [{ propName: 'style', allowedForPatterns: ['motion.*'] }] },
			],
			'class-name/no-class-name-prop': 'error',
			'design-tokens/no-arbitrary-design-values': 'error',
		},
	},
	{
		// Mail clients ignore stylesheets and classes, so email templates style with inline style props.
		files: ['src/emails/**/*.tsx'],
		rules: {
			'@smartive-eslint/forbid-component-props': 'off',
			'class-name/no-class-name-prop': 'off',
		},
	},
	{
		// gtag.js only treats a real arguments object in the data layer as a command; a rest array is ignored.
		files: ['src/lib/analytics/analytics.ts'],
		rules: { 'prefer-rest-params': 'off' },
	},
	{
		files: ['**/*.js', '**/*.mjs', '**/*.cjs'],
		...tseslint.configs.disableTypeChecked,
	},
	{
		files: ['test/e2e/**/*.ts'],
		rules: {
			// Playwright fixtures that depend on no other fixture take `{}` as their first parameter
			'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }],
		},
	},
	{
		files: ['test/e2e/projects/**/*.ts'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector: "CallExpression[callee.property.name='waitForTimeout']",
					message: 'Wait for a state with expect() or a locator instead of a fixed time.',
				},
				{
					selector: 'Literal[value=/(localhost|127\\.0\\.0\\.1):4000/]',
					message: 'Check auth users with the firebase fixture of test/e2e/test.ts, not in the emulator UI.',
				},
			],
		},
	},
	{
		files: ['test/e2e/**/*.ts'],
		ignores: ['test/e2e/test.ts'],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					paths: [
						{
							name: '@playwright/test',
							importNames: ['test'],
							message: "Import test from test/e2e/test.ts: it uses the worker's server and checks for browser errors.",
						},
					],
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.{ts,tsx}', 'src/integrations/**/*.{ts,tsx}'],
		ignores: ['src/modules/**/*.test.{ts,tsx}', 'src/integrations/**/*.test.{ts,tsx}'],
		rules: {
			...moduleSyntaxRules,
			'backend-architecture/safe-result-errors': 'error',
			'backend-architecture/filename-contract': 'error',
			'no-console': ['error', { allow: ['warn', 'error', 'info'] }],
		},
	},
	{
		files: ['src/modules/**/*.{ts,tsx}'],
		ignores: ['src/modules/**/*.test.{ts,tsx}'],
		rules: {
			'backend-architecture/no-cross-module-deep-imports': 'error',
			'no-restricted-imports': [
				'error',
				{
					paths: providerSdkImportPaths,
					patterns: providerSdkImportPatterns,
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.service.ts'],
		rules: {
			'backend-architecture/result-contract': 'error',
			'backend-architecture/no-service-throw': 'error',
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					paths: [
						...prismaClientImportPaths,
						{
							name: 'next/cache',
							message: 'Services must not call Next.js cache APIs. Cache reads in *.cache.ts, revalidate from actions.',
						},
						{
							name: 'next/navigation',
							message: 'Services must not call Next.js navigation APIs. Redirect from actions.',
						},
					],
					patterns: [
						{
							group: ['@/app/**', '@/components/**'],
							message: 'Services must not depend on app or component layers.',
						},
						{
							group: ['**/*.actions', '**/*.actions.*'],
							message: 'Services must not import Server Actions.',
						},
						{
							group: ['./*.cache', './*.cache.*'],
							message: 'A module cache wraps its own service, so the service must not import it.',
						},
						{
							group: ['@/modules/*/*.repository', '@/modules/*/*.repository.*', '@/modules/*/*.permissions'],
							message: 'Cross-module imports must go through the owning module service, not internals.',
						},
					],
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.cache.ts'],
		rules: {
			'backend-architecture/result-contract': 'error',
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					paths: [
						...prismaClientImportPaths,
						{
							name: 'next/cache',
							importNames: ['revalidatePath', 'revalidateTag', 'updateTag', 'refresh', 'unstable_cache'],
							message: 'Caches only declare cacheLife and cacheTag. Revalidate from actions.',
						},
						{
							name: 'next/headers',
							message: 'Cached reads must not depend on request data.',
						},
						{
							name: 'next/navigation',
							message: 'Caches must not call Next.js navigation APIs.',
						},
					],
					patterns: [
						{
							group: ['@/app/**', '@/components/**', '@/integrations/**'],
							message: 'Caches wrap their own module service.',
						},
						{
							group: ['**/*.actions', '**/*.actions.*', '**/*.repository', '**/*.repository.*'],
							message: 'Caches wrap their own module service, not actions or repositories.',
						},
					],
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.actions.ts'],
		rules: {
			'backend-architecture/action-file-contract': 'error',
			'backend-architecture/action-unknown-params': 'error',
			'backend-architecture/result-contract': 'error',
			'@typescript-eslint/naming-convention': [
				'error',
				{
					selector: 'variable',
					modifiers: ['const', 'exported'],
					types: ['function'],
					format: null,
					custom: {
						regex: 'Action$',
						match: true,
					},
				},
			],
			'no-restricted-syntax': [
				'error',
				...moduleSyntaxSelectors,
				{
					selector:
						'ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > ArrowFunctionExpression[async!=true]',
					message: 'Exported Server Actions must be async functions.',
				},
				{
					selector: 'ExportNamedDeclaration > VariableDeclaration > VariableDeclarator > FunctionExpression[async!=true]',
					message: 'Exported Server Actions must be async functions.',
				},
			],
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					paths: prismaClientImportPaths.map((path) => ({
						...path,
						message: 'Server Actions must not access Prisma.',
					})),
					patterns: [
						{
							group: ['**/*.repository', '**/*.repository.*'],
							message: 'Server Actions call services, not repositories.',
						},
						{
							group: ['**/*.permissions', '**/*.permissions.*'],
							message: 'Authorization belongs in services, not actions.',
						},
						{
							group: ['@/integrations/**'],
							message: 'Server Actions call services, not integrations.',
						},
						{
							group: ['@/app/**', '@/components/**'],
							message: 'Server Actions must not import app or component layers.',
						},
					],
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.repository{,.read,.write}.ts'],
		rules: {
			'backend-architecture/repository-export-naming': 'error',
			'no-restricted-syntax': ['error', ...moduleSyntaxSelectors, repositoryIncludeSelector, auditedModelWriteSelector],
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: [
								'**/*.service',
								'**/*.service.*',
								'**/*.actions',
								'**/*.actions.*',
								'**/*.permissions',
								'**/*.permissions.*',
							],
							message: 'Repositories must not import services, actions, or permissions.',
						},
						{
							group: ['@/integrations/**'],
							message: 'Repositories must not call integrations.',
						},
						{
							group: ['@/app/**', '@/components/**', '@/lib/firebase/**'],
							message: 'Repositories must not depend on app, components, or auth providers.',
						},
						{
							group: ['firebase-admin', 'firebase-admin/**', 'twilio', 'stripe', '@sendgrid/**'],
							message: 'Repositories must not import external provider SDKs.',
						},
					],
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.repository.write.ts'],
		rules: {
			'no-restricted-syntax': [
				'error',
				...moduleSyntaxSelectors,
				repositoryIncludeSelector,
				{
					selector: 'ImportDeclaration[source.value="@/lib/database/prisma"]',
					message: 'Write repositories write through the transaction auditedWrite passes in.',
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.{schemas,permissions,types}.ts'],
		rules: {
			'backend-architecture/types-file-no-runtime-functions': 'error',
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					paths: prismaClientImportPaths,
					patterns: [
						{
							group: [
								'**/*.service',
								'**/*.service.*',
								'**/*.repository',
								'**/*.repository.*',
								'**/*.actions',
								'**/*.actions.*',
							],
							message: 'Schemas, permissions, and types must stay free of service/repository/action imports.',
						},
						{
							group: ['@/integrations/**'],
							message: 'Schemas, permissions, and types must not import integrations.',
						},
					],
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.schemas.ts'],
		rules: {
			'@typescript-eslint/naming-convention': [
				'error',
				{
					selector: 'variable',
					modifiers: ['const', 'exported'],
					types: ['function'],
					format: ['camelCase'],
				},
				{
					selector: 'variable',
					modifiers: ['const', 'exported'],
					format: null,
					custom: {
						regex: 'Schema$',
						match: true,
					},
				},
			],
		},
	},
	{
		files: ['src/modules/**/*.permissions.ts'],
		rules: {
			'@typescript-eslint/naming-convention': [
				'error',
				{
					selector: 'variable',
					modifiers: ['const', 'exported'],
					types: ['function'],
					format: null,
					custom: {
						regex: '^(can|has|is|assert)[A-Z].*$',
						match: true,
					},
				},
			],
		},
	},
	{
		files: ['src/integrations/**/*.{ts,tsx}'],
		ignores: ['src/integrations/**/*.test.{ts,tsx}'],
		rules: {
			'backend-architecture/result-contract': 'error',
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					paths: prismaClientImportPaths.map((path) => ({
						...path,
						message: 'Integrations must not access Prisma.',
					})),
					patterns: [
						{
							group: ['@/modules/**'],
							message: 'Dependency direction is modules to integrations.',
						},
						{
							group: ['@/app/**', '@/components/**'],
							message: 'Integrations must not depend on app or component layers.',
						},
						{
							group: ['next/cache', 'next/navigation', 'next/headers'],
							message: 'Integrations must not call Next.js boundary APIs.',
						},
					],
				},
			],
		},
	},
	{
		files: ['src/components/**/*.{ts,tsx}'],
		rules: {
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					paths: [
						{
							name: '@/lib/database/prisma',
							message: 'Components call module actions/services instead of Prisma.',
						},
						...providerSdkImportPaths,
					],
					patterns: [
						{
							group: ['@/integrations/**'],
							message: 'Components call module actions instead of integrations.',
						},
						{
							group: [
								'@/modules/**/*.service',
								'@/modules/**/*.cache',
								'@/modules/**/*.repository',
								'@/modules/**/*.repository.*',
								'@/modules/**/*.permissions',
							],
							message: 'Components may import module actions and type-only contracts, not services or internals.',
						},
						{
							group: ['@/modules/**/*.schemas'],
							allowTypeImports: true,
							message: 'Components may import schema types only, never runtime Zod schemas.',
						},
						...providerSdkImportPatterns,
					],
				},
			],
		},
	},
	{
		files: ['src/app/**/*.{ts,tsx}'],
		ignores: ['src/app/api/v1/twilio/**/*.{ts,tsx}'],
		rules: {
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					paths: [
						{
							name: '@/lib/database/prisma',
							message: 'App boundaries call module services instead of Prisma.',
						},
						...providerSdkImportPaths,
					],
					patterns: [
						{
							group: ['@/integrations/**'],
							message: 'App boundaries call module services instead of integrations.',
						},
						{
							group: ['@/modules/**/*.repository', '@/modules/**/*.repository.*', '@/modules/**/*.permissions'],
							message: 'App boundaries must not import module repositories or permissions directly.',
						},
						...providerSdkImportPatterns,
					],
				},
			],
		},
	},
	{
		files: ['src/**/*.{ts,tsx}'],
		ignores: ['src/generated/**', 'src/lib/database/migrations/**'],
		rules: {
			'backend-architecture/kebab-case-paths': 'error',
			// Raw SQL bypasses select, the audited-model guard and auditedWrite.
			'no-restricted-properties': [
				'error',
				...['$executeRaw', '$executeRawUnsafe', '$queryRaw', '$queryRawUnsafe'].map((property) => ({
					property,
					message: 'Use the Prisma query API instead of raw SQL.',
				})),
			],
		},
	},
	{
		files: ['src/lib/**/*.{ts,tsx}'],
		rules: {
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['@/modules/**', '@/app/**', '@/components/**', '@/server/**'],
							message: 'lib is the shared kernel. It must not import modules, app routes, components, or request adapters.',
						},
					],
				},
			],
		},
	},
];
