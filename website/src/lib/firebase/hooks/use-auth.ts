'use client';

import { getFirebaseClientAuth, type FirebaseClientAuth } from '@/integrations/firebase/firebase-client.integration';
import { useFirebaseApp } from './use-firebase-app';

const authEmulatorUrl = process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;

export const useAuth = (): {
	auth: FirebaseClientAuth;
} => {
	const app = useFirebaseApp();
	const auth = getFirebaseClientAuth(app, authEmulatorUrl);

	return { auth };
};
