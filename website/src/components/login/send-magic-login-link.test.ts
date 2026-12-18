const mockReadPendingClaimIds = jest.fn(() => [] as string[]);
const mockSendLoginLinkAction = jest.fn();

jest.mock('@/components/campaign/campaign-submission/pending-claim-ids', () => ({
	readPendingClaimIds: () => mockReadPendingClaimIds(),
}));

jest.mock('@/modules/auth/auth.actions', () => ({
	sendLoginLinkAction: (...args: unknown[]): unknown => mockSendLoginLinkAction(...args),
}));

import { sendMagicLoginLink } from './send-magic-login-link';

describe('sendMagicLoginLink', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockReadPendingClaimIds.mockReturnValue([]);
		mockSendLoginLinkAction.mockResolvedValue({ success: true, data: undefined });
	});

	test('asks the server for a link to the page it was requested on', async () => {
		await sendMagicLoginLink({ email: 'ada@example.com', websiteBasePath: '/de/chf', returnTo: '/de/chf/donate' });

		expect(mockSendLoginLinkAction).toHaveBeenCalledWith({
			email: 'ada@example.com',
			websiteBasePath: '/de/chf',
			claimIds: [],
			returnTo: '/de/chf/donate',
		});
	});

	test('passes the pending claim ids from localStorage on', async () => {
		mockReadPendingClaimIds.mockReturnValue(['Ab12Cd34', 'Xy98Zk76']);

		await sendMagicLoginLink({ email: 'ada@example.com', websiteBasePath: '/de/chf' });

		expect(mockSendLoginLinkAction).toHaveBeenCalledWith(expect.objectContaining({ claimIds: ['Ab12Cd34', 'Xy98Zk76'] }));
	});

	test('adds an explicit claim id that is missing from localStorage', async () => {
		mockReadPendingClaimIds.mockReturnValue(['Ab12Cd34']);

		await sendMagicLoginLink({ email: 'ada@example.com', websiteBasePath: '/de/chf', claimId: ' Xy98Zk76 ' });

		expect(mockSendLoginLinkAction).toHaveBeenCalledWith(expect.objectContaining({ claimIds: ['Ab12Cd34', 'Xy98Zk76'] }));
	});

	test('does not duplicate an explicit claim id already present in localStorage', async () => {
		mockReadPendingClaimIds.mockReturnValue(['Ab12Cd34', 'Xy98Zk76']);

		await sendMagicLoginLink({ email: 'ada@example.com', websiteBasePath: '/de/chf', claimId: 'Ab12Cd34' });

		expect(mockSendLoginLinkAction).toHaveBeenCalledWith(expect.objectContaining({ claimIds: ['Ab12Cd34', 'Xy98Zk76'] }));
	});

	test('throws when the server could not send the link', async () => {
		mockSendLoginLinkAction.mockResolvedValue({ success: false, error: 'Could not send login link' });

		await expect(sendMagicLoginLink({ email: 'ada@example.com', websiteBasePath: '/de/chf' })).rejects.toThrow(
			'Could not send login link',
		);
	});
});
