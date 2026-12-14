import { defineConfig, devices, type ReporterDescription } from '@playwright/test';

const ci = !!process.env.CI;
// CI: blob for merging the shards' reports
const baseReporters: ReporterDescription[] = ci ? [['list'], ['github'], ['blob']] : [['list'], ['html', { open: 'never' }]];
// Not Storybook's 6006, so a running `npm run storybook` is never tested in place of the build.
const storybookUrl = 'http://localhost:6106';
// Locally the browser runs in Docker (docker-compose.yml), the image of CI, so screenshots match. E2E_LOCAL_BROWSER=1
// uses a local one instead, e.g. to watch with --headed; screenshots are then not compared.
const localBrowser = !!process.env.E2E_LOCAL_BROWSER;

export default defineConfig({
	testDir: '.',
	testMatch: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
	fullyParallel: true,
	forbidOnly: ci,
	// A retry would hide a flaky story; the report still shows it as flaky.
	retries: ci ? 1 : 0,
	timeout: 15_000,
	// Next to the spec: src/<group>/<name>/tests/__screenshots__/<story id>.png. One set, from the Linux browser.
	snapshotPathTemplate: '{testFileDir}/__screenshots__/{arg}{ext}',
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
	use: {
		baseURL: storybookUrl,
		// Stops the animations driven by JavaScript or SVG, which `animations: 'disabled'` does not reach.
		reducedMotion: 'reduce',
		trace: 'retain-on-failure',
		connectOptions: ci || localBrowser ? undefined : { wsEndpoint: 'ws://127.0.0.1:3920/', exposeNetwork: '<loopback>' },
	},
	expect: {
		toHaveScreenshot: {
			maxDiffPixelRatio: 0.005,
			animations: 'disabled',
		},
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'] },
		},
	],
	// The static build of `npm run storybook:build`.
	webServer: {
		command: 'http-server storybook-static -p 6106 --silent -c-1',
		url: storybookUrl,
		reuseExistingServer: !ci,
		timeout: 30_000,
	},
});
