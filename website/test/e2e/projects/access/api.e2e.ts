import { globSync, readFileSync } from 'node:fs';
import { expect, test } from '../../test';

test.use({ seed: false });

// Routes anyone may call. Every other route must turn away a request without credentials, so a new route without a
// guard fails here until it gets one or is added to this list.
const PUBLIC_ROUTES = new Set([
	'GET /api/events/e2e-unknown/calendar',
	'GET /api/exit-preview',
	'GET /api/geolocation',
	'GET /api/mapbox-static',
]);

// Their credential is a signature of the request, so a request without one is a bad request
const SIGNED_ROUTES = new Set(['POST /api/v1/stripe/webhook']);

const API_DIR = 'src/app/api';

const routes = globSync(`${API_DIR}/**/route.ts`).flatMap((file) => {
	const path = file.slice('src/app'.length, -'/route.ts'.length).replace(/\[[^\]]+\]/g, 'e2e-unknown');
	const methods = [
		...readFileSync(file, 'utf8').matchAll(
			/export\s+(?:async\s+)?(?:const|function)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g,
		),
	];

	return methods.map(([, method]) => ({ method, path }));
});

test('access api: finds the API routes', () => {
	expect(routes.length).toBeGreaterThan(10);
});

for (const { method, path } of routes.filter(({ method, path }) => !PUBLIC_ROUTES.has(`${method} ${path}`))) {
	test(`access api: ${method} ${path} turns away a request without credentials`, async ({ request }) => {
		const response = await request.fetch(path, { method, maxRedirects: 0, data: method === 'GET' ? undefined : {} });
		const status = response.status();

		if (status >= 300 && status < 400) {
			expect(response.headers().location).toMatch(/\/login(\?|$)/);
		} else {
			expect(SIGNED_ROUTES.has(`${method} ${path}`) ? [400] : [401, 403]).toContain(status);
		}
	});
}

test('access api: app routes turn away an invalid App Check token', async ({ request }) => {
	const response = await request.get('/api/v1/recipients/me', {
		headers: { 'X-Firebase-AppCheck': 'invalid', Authorization: 'Bearer invalid' },
	});

	expect(response.status()).toBe(401);
});
