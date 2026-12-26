import { seedDatabase } from '@/lib/database/seed/run-seed';
import { test as base } from '@playwright/test';
import { smokeFixtures, type SmokeFixtures } from '@smartive/utils/testing/playwright';
import { createFirebase, type Firebase } from './firebase';
import { createForm, type Form } from './form';

export { expect } from '@playwright/test';

type Fixtures = SmokeFixtures & {
	/** Reseed the worker's database before each test. Turn off with `test.use({ seed: false })` where no test depends on the data. */
	seed: boolean;
	resetDatabase: void;
	form: Form;
	firebase: Firebase;
};

/**
 * Use this `test` in every E2E file. Before each test it reseeds the worker's database (`seed`). It fails a test on
 * browser errors and warnings, uncaught exceptions and first-party responses >= 400 (`smoke`), and blocks requests to
 * other hosts. A test that expects such an issue asserts on `smoke.issues` and empties it.
 */
export const test = base.extend<Fixtures>({
	seed: [true, { option: true }],
	resetDatabase: [
		async ({ seed }, provide) => {
			if (seed) {
				await seedDatabase();
			}
			await provide();
		},
		{ auto: true },
	],
	form: async ({ page }, provide) => {
		await provide(createForm(page));
	},
	firebase: async ({}, provide) => {
		const firebase = createFirebase();
		await provide(firebase);
		await firebase.cleanUp();
	},
	...smokeFixtures({
		ignore: [
			// Vercel serves its analytics scripts itself; locally the request ends on a page
			/\/_vercel\/(speed-)?insights\/script\.js/,
			// dotLottie loads its WASM from jsDelivr or unpkg (csp.ts), which the tests block
			/(Primary|Backup|Buffered) WASM|load WASM|Retrying WASM|Buffered fallback failed|dotlottie-web/,
			// Stripe.js warns about HTTP, unverified Apple Pay domains and origin trials on localhost
			/js\.stripe\.com\/|^\[Stripe\.js\] /,
			// Forms log the rejected submissions they show to the user
			/ Form Error \{error: |^dynamic form validation errors: /,
			// Trace snapshots inject a script into every frame, which the sandboxed email preview blocks
			/^Blocked script execution in 'about:(srcdoc|blank)' because the document's frame is sandboxed/,
		],
		// localhost: the Firebase emulators
		allowHosts: [
			'localhost',
			'127.0.0.1',
			'*.stripe.com',
			'*.stripe.network',
			'*.stripecdn.com',
			'a.storyblok.com',
			'img2.storyblok.com',
		],
	}),
});
