import { type APIRequestContext, Browser, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import z from 'zod';
import { serverUrl, workerCount } from '../stack';

const ACTORS = {
	user: {
		email: 'power@portal.test',
		testId: 'welcome-message-portal',
		expectedPath: '/portal',
		state: 'playwright/.auth/user.json',
	},
	// A portal user without the admin role, of an organization with access to its own program only
	member: {
		email: 'smh2@portal.test',
		testId: 'welcome-message-portal',
		expectedPath: '/portal',
		state: 'playwright/.auth/member.json',
	},
	contributor: {
		email: 'coreh@dashboard.test',
		testId: 'welcome-message-dashboard',
		expectedPath: '/dashboard',
		state: 'playwright/.auth/contributor.json',
	},
	partner: {
		email: 'sl@partner.test',
		testId: 'welcome-message-partner-space',
		expectedPath: '/partner-space',
		state: 'playwright/.auth/partner.json',
	},
} as const;

export type Actor = keyof typeof ACTORS;

const firebaseOobCodesResponseSchema = z.object({
	oobCodes: z.array(
		z.object({
			email: z.string(),
			requestType: z.string(),
			oobCode: z.string(),
			oobLink: z.string(),
		}),
	),
});

const EMULATOR_API = 'http://127.0.0.1:9099/emulator/v1/projects/demo-social-income-local/oobCodes';

// The Firebase auth emulator keeps every sign-in link it "sent"
export const findLatestSignInLink = async (request: APIRequestContext, email: string): Promise<string | undefined> => {
	const response = await request.get(EMULATOR_API);
	const { oobCodes } = firebaseOobCodesResponseSchema.parse(await response.json());

	return oobCodes.filter((code) => code.email === email && code.requestType === 'EMAIL_SIGNIN').pop()?.oobLink;
};

export const loginAs = async (browser: Browser, actor: Actor): Promise<void> => {
	const context = await browser.newContext();
	const page = await context.newPage();

	const { email, testId, expectedPath, state } = ACTORS[actor];

	await page.goto('/en/usd');
	await page.getByTestId('login-button').click();
	await page.waitForURL((url) => url.pathname.endsWith('/login'));

	await page.locator('input[type="email"]').fill(email);
	await page.locator('form button[type="submit"]').click();
	await expect.poll(() => findLatestSignInLink(page.request, email), { timeout: 15_000 }).toBeTruthy();
	const latestLink = await findLatestSignInLink(page.request, email);

	if (!latestLink) {
		await context.close();
		throw new Error(`No EMAIL_SIGNIN oobCode found for ${email}`);
	}

	await page.goto(latestLink);
	await page.waitForURL((url) => url.pathname.includes('/auth/confirm-login'));

	// A hidden copy of the previous route can still be mounted (cacheComponents)
	const confirmButton = page.getByTestId('confirm-login-button').filter({ visible: true });
	await expect(
		confirmButton,
		`Expected confirm screen for "${actor}" (${email}) but confirm button was not found.`,
	).toBeVisible();
	await confirmButton.click();

	await page.waitForURL((url) => {
		return url.pathname.includes(expectedPath);
	});

	const currentPath = new URL(page.url()).pathname;
	expect(
		currentPath.includes(expectedPath),
		`Expected actor "${actor}" to land on "${expectedPath}", but got "${currentPath}"`,
	).toBeTruthy();
	await expect(page.getByTestId(testId)).toBeVisible();

	// Firebase keeps the signed-in user in IndexedDB, which is per origin including the port: copy it to every
	// worker's server. The session cookie applies to all of them already.
	const storageState = await context.storageState({ indexedDB: true });
	const loginOrigin = new URL(page.url()).origin;
	const origins = storageState.origins.flatMap((entry) =>
		entry.origin === loginOrigin
			? Array.from({ length: workerCount }, (_, index) => ({ ...entry, origin: serverUrl(index) }))
			: [entry],
	);
	await mkdir(dirname(state), { recursive: true });
	await writeFile(state, JSON.stringify({ ...storageState, origins }));

	await context.close();
};

export const storageStateOf = (actor: Actor) => ACTORS[actor].state;

/** Where the actor lands after the login, and when a signed-in actor opens the login page. */
export const homePathOf = (actor: Actor) => ACTORS[actor].expectedPath;
