import type { Result } from '@/lib/result';
import type { PublicRecipientTableView, RecipientStatusBreakdown, RecipientStatusBreakdownScope } from './recipient.types';

const mockGetPublicRecipientsTableView = jest.fn<Promise<Result<PublicRecipientTableView>>, [string]>();

const mockGetRecipientStatusBreakdown = jest.fn<
	Promise<Result<RecipientStatusBreakdown>>,
	[RecipientStatusBreakdownScope]
>();

jest.mock('@/modules/auth/session.service', () => ({
	getSessionByType: jest.fn(),
}));

jest.mock('next/cache', () => ({
	revalidatePath: jest.fn(),
}));

jest.mock('./recipient.service', () => ({
	getPublicRecipientsTableView: mockGetPublicRecipientsTableView,
}));

jest.mock('./recipient.cache', () => ({
	getRecipientStatusBreakdown: mockGetRecipientStatusBreakdown,
}));

import { getPublicRecipientsTableAction, getRecipientStatusBreakdownAction } from './recipient.actions';

const expectFailure = (result: Result<unknown>, error: string) => {
	expect(result.success).toBe(false);
	if (result.success) {
		throw new Error('Expected failure');
	}
	expect(result.error).toBe(error);
};

describe('getPublicRecipientsTableAction', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	test('returns invalid program id for non-string input', async () => {
		const result = await getPublicRecipientsTableAction(null);

		expectFailure(result, 'Invalid program id');
		expect(mockGetPublicRecipientsTableView).not.toHaveBeenCalled();
	});

	test('delegates to the recipient service with a trimmed program id', async () => {
		const recipientsResult: Result<PublicRecipientTableView> = {
			success: true,
			data: { tableRows: [], totalCount: 0 },
		};
		mockGetPublicRecipientsTableView.mockResolvedValue(recipientsResult);

		const result = await getPublicRecipientsTableAction(' program-2 ');

		expect(mockGetPublicRecipientsTableView).toHaveBeenCalledWith('program-2');
		expect(result).toEqual(recipientsResult);
	});
});

describe('getRecipientStatusBreakdownAction', () => {
	beforeEach(() => {
		jest.clearAllMocks();
	});

	test('accepts the lowercase country code that Storyblok stores', async () => {
		const breakdownResult: Result<RecipientStatusBreakdown> = {
			success: true,
			data: { activeCount: 1, formerCount: 0, suspendedCount: 0, newCount: 0, waitlistedCount: 0, totalCount: 1 },
		};
		mockGetRecipientStatusBreakdown.mockResolvedValue(breakdownResult);

		const result = await getRecipientStatusBreakdownAction({ countryIsoCode: 'lr' });

		expect(mockGetRecipientStatusBreakdown).toHaveBeenCalledWith({ countryIsoCode: 'LR' });
		expect(result).toEqual(breakdownResult);
	});

	test('rejects an unknown country code', async () => {
		const result = await getRecipientStatusBreakdownAction({ countryIsoCode: 'xx' });

		expectFailure(result, 'Invalid recipient status breakdown scope.');
		expect(mockGetRecipientStatusBreakdown).not.toHaveBeenCalled();
	});
});
