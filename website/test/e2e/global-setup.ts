import { PrismaClient } from '@/generated/prisma/client';
import type { FullConfig } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { smokeGlobalSetup } from '@smartive/utils/testing/playwright';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { BUILD_SOURCES_FILE, listBuildSources } from './build-sources';
import { adminDatabaseUrl, databaseUrl, serverUrl, templateDatabaseName, workerCount, workerDatabaseName } from './stack';

// `npx playwright test` runs against the last build: without this, a change to src/ that was not rebuilt passes
const assertBuildIsCurrent = () => {
	const sources = listBuildSources();
	if (
		!existsSync('.next/BUILD_ID') ||
		!existsSync(BUILD_SOURCES_FILE) ||
		readFileSync(BUILD_SOURCES_FILE, 'utf8') !== sources.join('\n') ||
		sources.some((file) => statSync(file).mtimeMs > statSync('.next/BUILD_ID').mtimeMs)
	) {
		throw new Error('The build is older than the code in src/: run `npm run e2e:build` (or `npm run test:e2e`).');
	}
};

// The first request of a route compiles nothing but still loads its modules, which can take longer than an assertion
// waits. Signed out, these redirect to the login, so they warm the proxy, the areas and the login page.
const WARM_UP_PATHS = ['/en/usd', '/portal', '/partner-space/recipients', '/en/usd/dashboard/contributions'];

const warmUpServers = () =>
	Promise.all(
		Array.from({ length: workerCount }, (_, index) =>
			Promise.all(
				WARM_UP_PATHS.map((path) =>
					fetch(new URL(path, serverUrl(index)), { signal: AbortSignal.timeout(60_000) }).then((response) =>
						response.text(),
					),
				),
			),
		),
	);

const globalSetup = async (config: FullConfig) => {
	if (config.workers > workerCount) {
		throw new Error(`Only ${workerCount} servers run: set E2E_WORKERS=${config.workers} instead of --workers.`);
	}
	assertBuildIsCurrent();

	const admin = new PrismaClient({ adapter: new PrismaPg({ connectionString: adminDatabaseUrl }) });
	try {
		// FORCE: the servers (started before the global setup) may hold connections
		await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${templateDatabaseName} WITH (FORCE)`);
		await admin.$executeRawUnsafe(`CREATE DATABASE ${templateDatabaseName}`);

		const templateUrl = databaseUrl(templateDatabaseName);
		execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
			stdio: ['ignore', 'ignore', 'inherit'],
			env: { ...process.env, DATABASE_URL: templateUrl, DATABASE_URL_UNPOOLED: templateUrl },
		});
		// The seed imports the shared Prisma client, which reads DATABASE_URL once when it is first imported
		process.env.DATABASE_URL = templateUrl;
		const { seedDatabase } = await import('@/lib/database/seed/run-seed');
		const { prisma } = await import('@/lib/database/prisma');
		await seedDatabase();
		// CREATE DATABASE … TEMPLATE fails while the template has connections
		await prisma.$disconnect();

		for (let index = 0; index < workerCount; index++) {
			const name = workerDatabaseName(index);
			await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
			await admin.$executeRawUnsafe(`CREATE DATABASE ${name} TEMPLATE ${templateDatabaseName}`);
		}
	} finally {
		await admin.$disconnect();
	}

	await warmUpServers();
	// Routes of the sitemap for pages.e2e.ts, read after the servers are up
	await smokeGlobalSetup({ baseURL: serverUrl(0) })(config);
};

export default globalSetup;
