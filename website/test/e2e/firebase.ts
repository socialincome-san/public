import { getFirebaseAdminAuth } from '@/integrations/firebase/firebase-admin.integration';
import {
	createFirebaseUserByPhoneNumber,
	deleteFirebaseUserByPhoneNumberIfExists,
	deleteFirebaseUserByUidIfExists,
	findFirebaseUserByEmail,
	findFirebaseUserByPhoneNumber,
} from '@/integrations/firebase/firebase-auth.integration';
import type { Result } from '@/lib/result';

/** An auth user of the Firebase emulator, which all workers share. */
export type FirebaseIdentity = { email: string } | { phone: string };

export type Firebase = ReturnType<typeof createFirebase>;

const unwrap = <T>(result: Result<T>): T => {
	if (!result.success) {
		throw new Error(result.error);
	}

	return result.data;
};

const findUser = async (identity: FirebaseIdentity) =>
	unwrap(
		'email' in identity
			? await findFirebaseUserByEmail(identity.email)
			: await findFirebaseUserByPhoneNumber(identity.phone),
	);

// With its seeded uid again, as after an emulator restart
const restoreSeededUser = async ({ uid, phone }: { uid: string; phone: string }) => {
	if (!(await findUser({ phone }))) {
		await getFirebaseAdminAuth().createUser({ uid, phoneNumber: phone });
	}
};

const remove = async (identity: FirebaseIdentity) => {
	if ('phone' in identity) {
		unwrap(await deleteFirebaseUserByPhoneNumberIfExists(identity.phone));

		return;
	}

	const user = await findUser(identity);
	if (user) {
		unwrap(await deleteFirebaseUserByUidIfExists(user.uid));
	}
};

export const createFirebase = () => {
	const claimed: FirebaseIdentity[] = [];
	const seeded: { uid: string; phone: string }[] = [];

	return {
		user: findUser,

		/**
		 * Reserves identities the test creates: removes their auth users now (a failed earlier run may have left them)
		 * and again after the test. Use identities no other file uses, e.g. with Date.now().
		 */
		claim: async (...identities: FirebaseIdentity[]) => {
			claimed.push(...identities);
			for (const identity of identities) {
				await remove(identity);
			}
		},

		/** Creates an auth user with this phone number, removed again after the test. */
		createUser: async (identity: { phone: string }) => {
			claimed.push(identity);
			await remove(identity);
			unwrap(await createFirebaseUserByPhoneNumber(identity.phone));
		},

		/** A seeded auth user the test changes or deletes: ensures it exists now and recreates it after the test. */
		keepSeeded: async ({ phone }: { phone: string }) => {
			const user = (await findUser({ phone })) ?? unwrap(await createFirebaseUserByPhoneNumber(phone));
			seeded.push({ uid: user.uid, phone });
		},

		// Runs every step, so one failure leaves no other identity behind in the shared emulators
		cleanUp: async () => {
			const steps = [
				...claimed.map((identity) => () => remove(identity)),
				...seeded.map((user) => () => restoreSeededUser(user)),
			];
			const failures: unknown[] = [];
			for (const step of steps) {
				try {
					await step();
				} catch (error) {
					failures.push(error);
				}
			}
			if (failures.length > 0) {
				throw new AggregateError(failures, 'Firebase clean-up failed');
			}
		},
	};
};
