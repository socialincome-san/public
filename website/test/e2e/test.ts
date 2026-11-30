import { test as base } from '@playwright/test';
import { smokeFixtures, type SmokeFixtures } from '@smartive/utils/testing/playwright';

export { expect } from '@playwright/test';

/**
 * Use this `test` in every E2E file. It fails a test on browser errors and warnings, uncaught exceptions and
 * first-party responses >= 400 (`smoke`), and blocks requests to other hosts. A test that expects such an issue
 * asserts on `smoke.issues` and empties it.
 */
export const test = base.extend<SmokeFixtures>({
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
