import { resultFail, resultOk } from '@/lib/result';
import type { ContributorSession } from '@/modules/contributors/contributor.types';

const mockGetSuppressedGroupIds = jest.fn();
const mockSetGroupSuppression = jest.fn();
const mockGetProgress = jest.fn();
const mockStartSequence = jest.fn();
const mockStopSequence = jest.fn();
const mockResumeSequence = jest.fn();
const mockGetNewsletter = jest.fn();
const mockSubscribeToNewsletter = jest.fn();
const mockUnsubscribeFromNewsletter = jest.fn();

jest.mock('@/integrations/sendgrid/sendgrid-subscription.integration', () => ({
	getSendgridSuppressedGroupIds: mockGetSuppressedGroupIds,
	setSendgridGroupSuppression: mockSetGroupSuppression,
}));

jest.mock('@/modules/mail/mail-sequences.service', () => ({
	getContributorSequenceProgress: mockGetProgress,
	startContributorSequence: mockStartSequence,
	stopContributorSequence: mockStopSequence,
	resumeContributorSequence: mockResumeSequence,
}));

jest.mock('@/modules/newsletter/newsletter.service', () => ({
	getActiveNewsletterSubscription: mockGetNewsletter,
	subscribeToNewsletter: mockSubscribeToNewsletter,
	unsubscribeFromNewsletter: mockUnsubscribeFromNewsletter,
	toNewsletterLanguage: (language: string | null) => language ?? 'en',
}));

import { changeEmailPreference, getEmailPreferences } from './email-preferences.service';

const contributor: ContributorSession = {
	type: 'contributor',
	id: 'contributor-1',
	gender: null,
	referral: 'other',
	email: 'lea@example.com',
	firstName: 'Lea',
	lastName: '',
	language: 'fr',
	street: null,
	number: null,
	city: null,
	zip: null,
	country: 'CH',
	stripeCustomerId: null,
};

const progress = (overrides: Record<string, unknown> = {}) =>
	resultOk({
		enabled: true,
		total: 4,
		started: true,
		startable: false,
		sent: 2,
		pending: 2,
		resumable: 0,
		...overrides,
	});

const notStarted = { started: false, startable: true, sent: 0, pending: 0 };

describe('email preferences service', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		process.env.SENDGRID_SUPPRESSION_LIST_ID = '51';
		process.env.SENDGRID_WELCOME_GROUP_ID = '52';
		process.env.SENDGRID_DONATIONS_GROUP_ID = '53';
		mockGetNewsletter.mockResolvedValue(resultOk({ email: 'lea@example.com', status: 'subscribed' }));
		mockGetSuppressedGroupIds.mockResolvedValue(resultOk([]));
		mockGetProgress.mockResolvedValue(progress());
		mockSetGroupSuppression.mockResolvedValue(resultOk(undefined));
		mockStartSequence.mockResolvedValue(resultOk({ scheduled: 4 }));
		mockStopSequence.mockResolvedValue(resultOk(undefined));
		mockResumeSequence.mockResolvedValue(resultOk({ scheduled: 2 }));
		mockSubscribeToNewsletter.mockResolvedValue(resultOk(undefined));
		mockUnsubscribeFromNewsletter.mockResolvedValue(resultOk(undefined));
	});

	afterEach(() => {
		delete process.env.SENDGRID_SUPPRESSION_LIST_ID;
		delete process.env.SENDGRID_WELCOME_GROUP_ID;
		delete process.env.SENDGRID_DONATIONS_GROUP_ID;
	});

	describe('getEmailPreferences', () => {
		test('combines the newsletter, the welcome series and the donations group', async () => {
			mockGetSuppressedGroupIds.mockResolvedValue(resultOk([53]));

			await expect(getEmailPreferences(contributor, { justSubscribed: false })).resolves.toEqual(
				resultOk({
					email: 'lea@example.com',
					canUnsubscribeFromAll: true,
					newsletter: { subscribed: true },
					welcome: { state: 'running', received: 2, total: 4 },
					donations: { subscribed: false },
				}),
			);
			expect(mockGetProgress).toHaveBeenCalledWith('donor-welcome', 'contributor-1');
		});

		test.each([
			['not-started', 'nothing was planned', notStarted, []],
			['completed', 'every email was sent', { sent: 4, pending: 0 }, []],
			['completed', 'the rest bounced or has an unknown delivery', { pending: 0 }, []],
			['stopped', 'the rest was skipped', { pending: 0, resumable: 2 }, []],
			// Before the dispatch skipped the rest
			['stopped', 'an email link unsubscribed', {}, [52]],
		])('shows the welcome series as %s when %s', async (state, _case, overrides, suppressed) => {
			mockGetProgress.mockResolvedValue(progress(overrides));
			mockGetSuppressedGroupIds.mockResolvedValue(resultOk(suppressed));

			const result = await getEmailPreferences(contributor, { justSubscribed: false });

			expect(result.success && result.data.welcome?.state).toBe(state);
		});

		test('leaves out what is not set up or not live yet', async () => {
			delete process.env.SENDGRID_DONATIONS_GROUP_ID;
			mockGetProgress.mockResolvedValue(progress({ ...notStarted, enabled: false }));

			const result = await getEmailPreferences(contributor, { justSubscribed: false });

			expect(result.success && result.data).toMatchObject({ welcome: null, donations: null });
		});

		test('hides the welcome series from someone who has not donated', async () => {
			mockGetProgress.mockResolvedValue(progress({ ...notStarted, startable: false }));

			const result = await getEmailPreferences(contributor, { justSubscribed: false });

			expect(result.success && result.data.welcome).toBeNull();
		});

		test('keeps a running series visible after the switch is turned off, so it can be stopped', async () => {
			mockGetProgress.mockResolvedValue(progress({ enabled: false }));

			const result = await getEmailPreferences(contributor, { justSubscribed: false });

			expect(result.success && result.data.welcome?.state).toBe('running');
		});

		test.each([
			[true, 'the series has not started', notStarted, [53]],
			[true, 'the switch is off but the series still runs', { enabled: false }, [53]],
			[true, 'the series is completed but the group holds the newsletter series too', { sent: 4, pending: 0 }, [53]],
			[false, 'the welcome group is left too', notStarted, [52, 53]],
		])('offers to unsubscribe from all: %s when %s', async (expected, _case, overrides, suppressed) => {
			mockGetNewsletter.mockResolvedValue(resultOk(null));
			mockGetProgress.mockResolvedValue(progress(overrides));
			mockGetSuppressedGroupIds.mockResolvedValue(resultOk(suppressed));

			const result = await getEmailPreferences(contributor, { justSubscribed: false });

			expect(result.success && result.data.canUnsubscribeFromAll).toBe(expected);
		});

		test.each([
			[true, 'SendGrid does not find the new contact yet', null],
			[false, 'SendGrid already knows about a later unsubscribe', { email: 'lea@example.com', status: 'unsubscribed' }],
		])('shows someone who just subscribed as subscribed: %s when %s', async (expected, _case, contact) => {
			mockGetNewsletter.mockResolvedValue(resultOk(contact));

			const result = await getEmailPreferences(contributor, { justSubscribed: true });

			expect(result.success && result.data.newsletter).toEqual({ subscribed: expected });
		});

		test('asks SendGrid for no groups when none is set up', async () => {
			delete process.env.SENDGRID_WELCOME_GROUP_ID;
			delete process.env.SENDGRID_DONATIONS_GROUP_ID;

			await getEmailPreferences(contributor, { justSubscribed: false });

			expect(mockGetSuppressedGroupIds).not.toHaveBeenCalled();
		});

		test('shows the rest and offers to unsubscribe from all when the newsletter cannot be read', async () => {
			mockGetNewsletter.mockResolvedValue(resultFail('Could not get newsletter subscription'));
			mockGetSuppressedGroupIds.mockResolvedValue(resultOk([52, 53]));

			await expect(getEmailPreferences(contributor, { justSubscribed: false })).resolves.toEqual(
				resultOk({
					email: 'lea@example.com',
					canUnsubscribeFromAll: true,
					newsletter: null,
					welcome: { state: 'stopped', received: 2, total: 4 },
					donations: { subscribed: false },
				}),
			);
		});

		test('fails when SendGrid cannot be read', async () => {
			mockGetSuppressedGroupIds.mockResolvedValue(resultFail('Could not get unsubscribe status'));

			await expect(getEmailPreferences(contributor, { justSubscribed: false })).resolves.toEqual(
				resultFail('Could not get email preferences'),
			);
		});
	});

	describe('changeEmailPreference', () => {
		test('subscribes to the newsletter without the newsletter welcome series', async () => {
			await changeEmailPreference(contributor, 'subscribe-newsletter');

			expect(mockSubscribeToNewsletter).toHaveBeenCalledWith(
				{
					email: 'lea@example.com',
					firstname: 'Lea',
					lastname: undefined,
					language: 'fr',
					country: 'CH',
					isContributor: true,
				},
				{ welcome: false },
			);
		});

		test('stops the welcome series in its group, then skips the rest', async () => {
			await expect(changeEmailPreference(contributor, 'stop-welcome')).resolves.toEqual(resultOk(undefined));

			expect(mockSetGroupSuppression).toHaveBeenCalledWith('lea@example.com', 52, true);
			expect(mockStopSequence).toHaveBeenCalledWith('donor-welcome', 'contributor-1');
		});

		test('resubscribes to the group before resuming or starting the series', async () => {
			await changeEmailPreference(contributor, 'resume-welcome');
			mockGetProgress.mockResolvedValue(progress(notStarted));
			await changeEmailPreference(contributor, 'start-welcome');

			expect(mockSetGroupSuppression).toHaveBeenCalledTimes(2);
			expect(mockSetGroupSuppression).toHaveBeenCalledWith('lea@example.com', 52, false);
			expect(mockResumeSequence).toHaveBeenCalledWith('donor-welcome', 'contributor-1');
			expect(mockStartSequence).toHaveBeenCalledWith('donor-welcome', 'contributor-1');
		});

		test.each([
			['start-welcome', 'has not donated', { ...notStarted, startable: false }],
			['resume-welcome', 'never had the series', notStarted],
			['resume-welcome', 'has nothing left to resume', { pending: 0 }],
			['resume-welcome', 'finds the series switched off', { enabled: false }],
		] as const)('refuses %s and keeps the unsubscribe of someone who %s', async (change, _case, overrides) => {
			mockGetProgress.mockResolvedValue(progress(overrides));

			await expect(changeEmailPreference(contributor, change)).resolves.toEqual(
				resultFail('Could not change the welcome series'),
			);
			expect(mockSetGroupSuppression).not.toHaveBeenCalled();
			expect(mockStartSequence).not.toHaveBeenCalled();
			expect(mockResumeSequence).not.toHaveBeenCalled();
		});

		test('leaves the series alone when the group cannot be changed', async () => {
			mockSetGroupSuppression.mockResolvedValue(resultFail('Could not update unsubscribe status'));

			await expect(changeEmailPreference(contributor, 'stop-welcome')).resolves.toEqual(
				resultFail('Could not update unsubscribe status'),
			);
			expect(mockStopSequence).not.toHaveBeenCalled();
		});

		test('changes the donations group', async () => {
			await changeEmailPreference(contributor, 'unsubscribe-donations');

			expect(mockSetGroupSuppression).toHaveBeenCalledWith('lea@example.com', 53, true);
		});

		test('unsubscribes from everything that is set up', async () => {
			await expect(changeEmailPreference(contributor, 'unsubscribe-all')).resolves.toEqual(resultOk(undefined));

			expect(mockSetGroupSuppression).toHaveBeenCalledWith('lea@example.com', 51, true);
			expect(mockSetGroupSuppression).toHaveBeenCalledWith('lea@example.com', 52, true);
			expect(mockStopSequence).toHaveBeenCalled();
			expect(mockSetGroupSuppression).toHaveBeenCalledWith('lea@example.com', 53, true);
		});

		test('adds nobody to the newsletter list when unsubscribing from everything', async () => {
			await changeEmailPreference(contributor, 'unsubscribe-all');

			expect(mockUnsubscribeFromNewsletter).not.toHaveBeenCalled();
		});

		test('still leaves the other groups when the newsletter group cannot be changed', async () => {
			mockSetGroupSuppression.mockResolvedValueOnce(resultFail('Could not update unsubscribe status'));

			await expect(changeEmailPreference(contributor, 'unsubscribe-all')).resolves.toEqual(
				resultFail('Could not unsubscribe'),
			);
			expect(mockSetGroupSuppression).toHaveBeenCalledWith('lea@example.com', 52, true);
			expect(mockSetGroupSuppression).toHaveBeenCalledWith('lea@example.com', 53, true);
		});

		test('fails without an email address', async () => {
			await expect(changeEmailPreference({ ...contributor, email: null }, 'stop-welcome')).resolves.toEqual(
				resultFail('Email missing in contributor'),
			);
		});
	});
});
