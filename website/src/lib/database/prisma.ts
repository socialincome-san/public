import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prismaClientSingleton = () => {
	const adapter = new PrismaPg({
		connectionString: process.env.DATABASE_URL,
	});

	return new PrismaClient({ adapter });
};

// Keeps one client across hot reloads in development. Not declared as a global, so the client stays reachable only
// through this module, whose imports lint restricts to repositories.
const HOT_RELOAD_KEY = 'prisma';

const isPrismaClient = (value: unknown): value is ReturnType<typeof prismaClientSingleton> =>
	typeof value === 'object' && value !== null && '$transaction' in value;

const hotReloadClient: unknown = Reflect.get(globalThis, HOT_RELOAD_KEY);

export const prisma = isPrismaClient(hotReloadClient) ? hotReloadClient : prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') {
	Reflect.set(globalThis, HOT_RELOAD_KEY, prisma);
}
