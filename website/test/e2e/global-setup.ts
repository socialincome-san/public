import { PrismaClient } from '@/generated/prisma/client';
import type { FullConfig } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { smokeGlobalSetup } from '@smartive/utils/testing/playwright';
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { adminDatabaseUrl, databaseUrl, serverUrl, templateDatabaseName, workerCount, workerDatabaseName } from './stack';

// Sources of the build; tests, stories and docs next to them are not part of it
const BUILD_SOURCES = ['src', '../design-system/src'];
const NOT_BUILT = /\.(test|stories)\.tsx?$|\.md$|\/tests\/|__screenshots__/;

// A directory's own time changes when a file in it is added or deleted
const newestSourceChange = (directory: string): number =>
	readdirSync(directory, { withFileTypes: true }).reduce((newest, entry) => {
		const path = join(directory, entry.name);
		if (NOT_BUILT.test(path)) {
			return newest;
		}

		return Math.max(newest, entry.isDirectory() ? newestSourceChange(path) : statSync(path).mtimeMs);
	}, statSync(directory).mtimeMs);

// `npx playwright test` runs against the last build: without this, a change to src/ that was not rebuilt passes
const assertBuildIsCurrent = () => {
	const builtAt = statSync('.next/BUILD_ID').mtimeMs;
	const changedAt = Math.max(...BUILD_SOURCES.map(newestSourceChange));
	if (changedAt > builtAt) {
		throw new Error('The build is older than the code in src/: run `npm run e2e:build` (or `npm run test:e2e`).');
	}
};

// The first request of a route compiles nothing but still loads its modules, which can take longer than an assertion
// waits. Signed out, these redirect to the login, so they warm the proxy, the areas and the login page.
const WARM_UP_PATHS = ['/en/usd', '/portal', '/partner-space/recipients', '/en/usd/dashboard/contributions'];

const warmUpServers = () =>
	Promise.all(
		Array.from({ length: workerCount }, (_, index) =>
			Promise.all(WARM_UP_PATHS.map((path) => fetch(new URL(path, serverUrl(index))).then((response) => response.text()))),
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
