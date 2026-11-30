import * as dotenv from 'dotenv';
import { availableParallelism } from 'node:os';

// Before the settings below read the environment; the first file wins
dotenv.config({ path: '.env.test', quiet: true });
dotenv.config({ path: '.env.local', quiet: true });

// Every Playwright worker gets its own database and its own `next start` against it, so tests can reseed and write
// without seeing each other. The Firebase emulators are shared: tests that create auth users use identities no other
// file touches. Ports and the database are not the ones of `mise dev`, so a running dev setup is left alone.

const ci = !!process.env.CI;

/** Set E2E_WORKERS instead of passing --workers: the config starts one server per worker. */
export const workerCount = Number(
	process.env.E2E_WORKERS ?? (ci ? 3 : Math.min(4, Math.max(1, availableParallelism() - 2))),
);
if (!Number.isInteger(workerCount) || workerCount < 1) {
	throw new Error(`E2E_WORKERS must be a positive integer, got "${process.env.E2E_WORKERS}".`);
}

const firstPort = Number(process.env.E2E_PORT ?? 3100);

export const serverUrl = (parallelIndex: number) => `http://localhost:${firstPort + parallelIndex}`;

/** CI runs Postgres as a job service; locally it is `postgres-e2e` of docker-compose.yml. */
export const adminDatabaseUrl =
	process.env.E2E_DATABASE_URL ?? 'postgresql://social-income:social-income@localhost:5442/social-income';

export const templateDatabaseName = 'e2e_template';

export const workerDatabaseName = (parallelIndex: number) => `e2e_worker_${parallelIndex}`;

export const databaseUrl = (name: string) => {
	const url = new URL(adminDatabaseUrl);
	url.pathname = `/${name}`;

	return url.href;
};

/**
 * Locally the browser runs in Docker (docker-compose.yml) so screenshots match CI's Linux. CI runs inside the same
 * Playwright image and needs no remote browser. E2E_LOCAL_BROWSER=1 uses a local one, e.g. for --headed (test:e2e:debug);
 * screenshots then differ and are not compared.
 */
export const localBrowser = ci || process.env.E2E_LOCAL_BROWSER === '1';

export const browserWsEndpoint = 'ws://127.0.0.1:3910/';

// The emulator UI starts after all emulators
export const firebaseEmulatorReadyUrl = 'http://127.0.0.1:4000/';
