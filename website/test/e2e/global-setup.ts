import { PrismaClient } from '@/generated/prisma/client';
import type { FullConfig } from '@playwright/test';
import { PrismaPg } from '@prisma/adapter-pg';
import { smokeGlobalSetup } from '@smartive/utils/testing/playwright';
import { execFileSync } from 'node:child_process';
import { adminDatabaseUrl, databaseUrl, serverUrl, templateDatabaseName, workerCount, workerDatabaseName } from './stack';

const connect = (url: string) => new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const prepareTemplate = async () => {
	const url = databaseUrl(templateDatabaseName);
	execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
		stdio: ['ignore', 'ignore', 'inherit'],
		env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
	});

	// The seed imports the shared Prisma client, which reads DATABASE_URL once when it is first imported
	process.env.DATABASE_URL = url;
	const { seedDatabase } = await import('@/lib/database/seed/run-seed');
	const { prisma } = await import('@/lib/database/prisma');
	await seedDatabase();
	// CREATE DATABASE … TEMPLATE fails while the template has connections
	await prisma.$disconnect();
};

const globalSetup = async (config: FullConfig) => {
	if (config.workers > workerCount) {
		throw new Error(`Only ${workerCount} servers run: set E2E_WORKERS=${config.workers} instead of --workers.`);
	}

	const admin = connect(adminDatabaseUrl);
	try {
		// FORCE: the servers (started before the global setup) may hold connections
		await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${templateDatabaseName} WITH (FORCE)`);
		await admin.$executeRawUnsafe(`CREATE DATABASE ${templateDatabaseName}`);
		await prepareTemplate();

		for (let index = 0; index < workerCount; index++) {
			const name = workerDatabaseName(index);
			await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
			await admin.$executeRawUnsafe(`CREATE DATABASE ${name} TEMPLATE ${templateDatabaseName}`);
		}
	} finally {
		await admin.$disconnect();
	}

	// Routes of the sitemap for pages.e2e.ts, read after the servers are up
	await smokeGlobalSetup({ baseURL: serverUrl(0) })(config);
};

export default globalSetup;
