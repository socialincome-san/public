import { defineConfig, type BrowserContext, type ReporterDescription } from '@playwright/test';
import {
	browserWsEndpoint,
	databaseUrl,
	firebaseEmulatorReadyUrl,
	localBrowser,
	serverUrl,
	workerCount,
	workerDatabaseName,
} from './test/e2e/stack';

// Deterministic Storyblok fixtures for the servers and the tests' own Storyblok reads
process.env.E2E_STORYBLOK_MOCK = '1';

const ci = !!process.env.CI;
// CI: blob for merging the shards' reports, list for progress in the log (the dot reporter flushes every 80 tests)
const baseReporters: ReporterDescription[] = ci ? [['list'], ['github'], ['blob']] : [['list'], ['html', { open: 'never' }]];

// Workers load this config too, before any test file: the browser and Prisma in the tests then use the worker's
// server and database. The main process (global setup) has no worker index.
const workerIndex = process.env.TEST_PARALLEL_INDEX === undefined ? undefined : Number(process.env.TEST_PARALLEL_INDEX);
if (workerIndex !== undefined) {
	process.env.DATABASE_URL = databaseUrl(workerDatabaseName(workerIndex));
}

const anonymous: Awaited<ReturnType<BrowserContext['storageState']>> = { cookies: [], origins: [] };

export default defineConfig({
	testDir: './test',
	testMatch: ['**/*.e2e.ts'],
	globalSetup: './test/e2e/global-setup.ts',

	// Files run in parallel, each on its worker's database; tests in a file run in order
	fullyParallel: false,
	workers: workerCount,

	forbidOnly: ci,
	retries: ci ? 1 : 0,
	maxFailures: ci ? 10 : undefined,

	snapshotDir: 'snapshots',
	snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{testFilePath}/{testName}{ext}',
	// A local browser renders differently from CI's Linux
	ignoreSnapshots: localBrowser && !ci,

	reporter: [
		...baseReporters,
		// Only CI uploads to flakiness.io; local runs keep their reporters
		...(ci
			? [
					[
						'@flakiness/playwright',
						{ flakinessProject: 'Social-Income/public', outputFolder: 'flakiness-report/playwright' },
					] satisfies ReporterDescription,
				]
			: []),
	],
	reportSlowTests: { max: 10, threshold: 15_000 },

	use: {
		baseURL: workerIndex === undefined ? undefined : serverUrl(workerIndex),
		// The same zone as the servers (webServer env), as in CI, so dates render alike on both sides
		timezoneId: 'UTC',
		// Per action, not per test: a blocked click fails after 10s instead of using up the test timeout
		actionTimeout: 10_000,
		screenshot: 'only-on-failure',
		trace: 'retain-on-failure',
		video: 'retain-on-failure',
		connectOptions: localBrowser ? undefined : { wsEndpoint: browserWsEndpoint, exposeNetwork: '<loopback>' },
	},

	expect: {
		// Workers share the machine's CPU, so a page can take longer than Playwright's default 5s
		timeout: 10_000,
		toHaveScreenshot: {
			maxDiffPixelRatio: 0.005,
			animations: 'disabled',
		},
	},

	projects: [
		{
			name: 'setup-auth',
			testMatch: /setup-auth\.ts/,
			use: { storageState: anonymous },
		},
		{
			name: 'portal',
			testMatch: /projects\/portal\/.*\.e2e\.ts/,
			use: { storageState: 'playwright/.auth/user.json' },
			dependencies: ['setup-auth'],
		},
		{
			name: 'dashboard',
			testMatch: /projects\/dashboard\/.*\.e2e\.ts/,
			use: { storageState: 'playwright/.auth/contributor.json' },
			dependencies: ['setup-auth'],
		},
		{
			name: 'partner-space',
			testMatch: /projects\/partner-space\/.*\.e2e\.ts/,
			use: { storageState: 'playwright/.auth/partner.json' },
			dependencies: ['setup-auth'],
		},
		{
			// Signs in as each actor itself (playwright/.auth/<actor>.json)
			name: 'access',
			testMatch: /projects\/access\/.*\.e2e\.ts/,
			use: { storageState: anonymous },
			dependencies: ['setup-auth'],
		},
		{
			name: 'mobile-app-api',
			testMatch: /projects\/mobile-app-api\/.*\.e2e\.ts/,
			use: { storageState: anonymous },
		},
		{
			name: 'website',
			testMatch: /projects\/website\/.*\.e2e\.ts/,
			use: { storageState: anonymous },
		},
	],

	// Built beforehand (npm run test:e2e). Never reuses a website server: it could run an older build.
	webServer: [
		{
			name: 'firebase',
			command: 'npm run emulator:start',
			url: firebaseEmulatorReadyUrl,
			// CI starts them before the build to save the wait; locally those of `mise dev` serve too
			reuseExistingServer: true,
			timeout: 120_000,
			// Killed outright, the CLI leaves the Java emulators running and holding their ports
			gracefulShutdown: { signal: 'SIGINT', timeout: 15_000 },
		},
		...Array.from({ length: workerCount }, (_, index) => ({
			name: `website-${index}`,
			command: 'npm run start',
			url: serverUrl(index),
			reuseExistingServer: false,
			timeout: 60_000,
			env: {
				TZ: 'UTC',
				PORT: new URL(serverUrl(index)).port,
				BASE_URL: serverUrl(index),
				DATABASE_URL: databaseUrl(workerDatabaseName(index)),
				// Without a list, newsletter and preference requests fail before they reach SendGrid
				SENDGRID_LIST_ID: '',
			},
		})),
	],
});
