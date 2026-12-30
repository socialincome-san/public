const mockGetUserByEmail = jest.fn();
const mockUpdateUser = jest.fn();
const mockCreateUser = jest.fn();
const mockDeleteUser = jest.fn();
const mockGenerateSignInWithEmailLink = jest.fn();

jest.mock('./firebase-admin.integration', () => ({
	getFirebaseAdminAuth: () => ({
		getUserByEmail: mockGetUserByEmail,
		updateUser: mockUpdateUser,
		createUser: mockCreateUser,
		deleteUser: mockDeleteUser,
		generateSignInWithEmailLink: mockGenerateSignInWithEmailLink,
	}),
	getFirebaseAdminAppCheck: jest.fn(),
}));

import { generateFirebaseSignInLink, synchronizeFirebaseSurveyUser } from './firebase-auth.integration';

const userNotFoundError = (): Error & { code: string } =>
	Object.assign(new Error('not found'), { code: 'auth/user-not-found' });

describe('synchronizeFirebaseSurveyUser', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockUpdateUser.mockResolvedValue({ uid: 'survey-uid' });
		mockCreateUser.mockResolvedValue({ uid: 'new-survey-uid' });
		mockDeleteUser.mockResolvedValue(undefined);
	});

	test('refuses to overwrite an existing Firebase user that is not the survey user', async () => {
		mockGetUserByEmail.mockImplementation((email: string) => {
			if (email === 'victim@example.com') {
				return Promise.resolve({ uid: 'victim-uid', email });
			}

			return Promise.reject(userNotFoundError());
		});

		const result = await synchronizeFirebaseSurveyUser({
			nextEmail: 'victim@example.com',
			nextPassword: 'survey-password',
		});

		expect(result).toEqual({ success: false, error: 'Survey email is already in use' });
		expect(mockUpdateUser).not.toHaveBeenCalled();
		expect(mockCreateUser).not.toHaveBeenCalled();
		expect(mockDeleteUser).not.toHaveBeenCalled();
	});

	test('refuses email changes that would overwrite or delete an unrelated Firebase user', async () => {
		mockGetUserByEmail.mockImplementation((email: string) => {
			if (email === 'old@example.com') {
				return Promise.resolve({ uid: 'survey-uid', email });
			}
			if (email === 'victim@example.com') {
				return Promise.resolve({ uid: 'victim-uid', email });
			}

			return Promise.reject(userNotFoundError());
		});

		const result = await synchronizeFirebaseSurveyUser({
			previousEmail: 'old@example.com',
			nextEmail: 'victim@example.com',
			nextPassword: 'survey-password',
		});

		expect(result).toEqual({ success: false, error: 'Survey email is already in use' });
		expect(mockUpdateUser).not.toHaveBeenCalled();
		expect(mockDeleteUser).not.toHaveBeenCalled();
	});

	test('creates a Firebase user for a previously unused survey email', async () => {
		mockGetUserByEmail.mockImplementation(() => Promise.reject(userNotFoundError()));

		const result = await synchronizeFirebaseSurveyUser({
			nextEmail: 'survey@example.com',
			nextPassword: 'survey-password',
		});

		expect(result).toEqual({ success: true, data: undefined });
		expect(mockCreateUser).toHaveBeenCalledWith({
			email: 'survey@example.com',
			password: 'survey-password',
			emailVerified: true,
		});
		expect(mockUpdateUser).not.toHaveBeenCalled();
	});

	test('updates password for the owned survey user and deletes only the previous survey uid on email change', async () => {
		mockGetUserByEmail.mockImplementation((email: string) => {
			if (email === 'old@example.com') {
				return Promise.resolve({ uid: 'survey-uid', email });
			}

			return Promise.reject(userNotFoundError());
		});

		const result = await synchronizeFirebaseSurveyUser({
			previousEmail: 'old@example.com',
			nextEmail: 'new-survey@example.com',
			nextPassword: 'new-password',
		});

		expect(result).toEqual({ success: true, data: undefined });
		expect(mockCreateUser).toHaveBeenCalledWith({
			email: 'new-survey@example.com',
			password: 'new-password',
			emailVerified: true,
		});
		expect(mockDeleteUser).toHaveBeenCalledWith('survey-uid');
	});
});

describe('generateFirebaseSignInLink', () => {
	const continueUrl = 'https://socialincome.org/de/chf/auth/confirm-login?email=ada%40example.com';

	beforeEach(() => {
		jest.clearAllMocks();
	});

	test('creates a link that the website finishes itself', async () => {
		mockGenerateSignInWithEmailLink.mockResolvedValue('https://auth.example.org/action?oobCode=one-time-code');

		await expect(generateFirebaseSignInLink('ada@example.com', continueUrl)).resolves.toEqual({
			success: true,
			data: 'https://auth.example.org/action?oobCode=one-time-code',
		});
		expect(mockGenerateSignInWithEmailLink).toHaveBeenCalledWith('ada@example.com', {
			url: continueUrl,
			handleCodeInApp: true,
		});
	});

	test('returns a stable error when Firebase rejects the request', async () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		mockGenerateSignInWithEmailLink.mockRejectedValue(new Error('auth/unauthorized-continue-uri'));

		await expect(generateFirebaseSignInLink('ada@example.com', continueUrl)).resolves.toEqual({
			success: false,
			error: 'Could not generate sign-in link',
		});
		consoleError.mockRestore();
	});
});
