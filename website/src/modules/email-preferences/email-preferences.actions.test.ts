import { resultFail, resultOk } from '@/lib/result';

const mockChangeEmailPreference = jest.fn();
const cookieStore = { set: jest.fn(), delete: jest.fn() };

jest.mock('next/headers', () => ({ cookies: () => Promise.resolve(cookieStore) }));
jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('@/modules/auth/session.service', () => ({
	getSessionByType: () => Promise.resolve(resultOk({ id: 'contributor-1' })),
}));
jest.mock('./email-preferences.service', () => ({ changeEmailPreference: mockChangeEmailPreference }));

import { changeEmailPreferenceAction } from './email-preferences.actions';

describe('changeEmailPreferenceAction', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockChangeEmailPreference.mockResolvedValue(resultOk(undefined));
	});

	test('remembers who just subscribed to the newsletter', async () => {
		await changeEmailPreferenceAction('subscribe-newsletter');

		expect(cookieStore.set).toHaveBeenCalledWith(
			expect.objectContaining({ name: 'newsletter-just-subscribed', value: 'contributor-1' }),
		);
	});

	test.each(['unsubscribe-newsletter', 'unsubscribe-all'])('forgets it after %s', async (change) => {
		await changeEmailPreferenceAction(change);

		expect(cookieStore.delete).toHaveBeenCalledWith('newsletter-just-subscribed');
	});

	test('remembers nothing when the change failed', async () => {
		mockChangeEmailPreference.mockResolvedValue(resultFail('Could not update newsletter subscription'));

		await changeEmailPreferenceAction('subscribe-newsletter');

		expect(cookieStore.set).not.toHaveBeenCalled();
	});
});
