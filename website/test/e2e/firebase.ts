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

const ensurePhoneUser = async (phone: string) => {
	if (!(await findUser({ phone }))) {
		unwrap(await createFirebaseUserByPhoneNumber(phone));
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
	const seeded: string[] = [];

	return {
		/** The auth user with this email or phone number, or null. */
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
		keepSeeded: async (identity: { phone: string }) => {
			seeded.push(identity.phone);
			await ensurePhoneUser(identity.phone);
		},

		cleanUp: async () => {
			for (const identity of claimed) {
				await remove(identity);
			}
			for (const phone of seeded) {
				await ensurePhoneUser(phone);
			}
		},
	};
};
