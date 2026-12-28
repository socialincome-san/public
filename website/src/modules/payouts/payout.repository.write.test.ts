import { Currency, PayoutStatus } from '@/generated/prisma/enums';
import type { PreviewPayout } from '@/modules/payout-processes/payout-process.types';

const mockCreateManyAndReturn = jest.fn();
const mockUpdate = jest.fn();
const mockUpdateMany = jest.fn();
const mockCreateAuditEvents = jest.fn();

jest.mock('@/lib/database/prisma', () => ({
	prisma: {
		$transaction: (work: (transaction: unknown) => Promise<unknown>) =>
			work({
				payout: {
					createManyAndReturn: mockCreateManyAndReturn,
					update: mockUpdate,
					updateMany: mockUpdateMany,
					findUnique: ({ where }: { where: { id: string } }) =>
						Promise.resolve({
							recipientId: `recipient-of-${where.id}`,
							currency: 'SLE',
							amount: 250,
							paymentAt: new Date('2026-09-01T00:00:00.000Z'),
						}),
				},
				auditEvent: { createMany: mockCreateAuditEvents, findFirst: () => Promise.resolve(null) },
			}),
	},
}));

import {
	createPayoutProcessPayouts,
	updatePayout,
	updatePayoutStatus,
	updatePayoutStatusByRecipient,
} from './payout.repository.write';

const audit = { actor: { type: 'user' as const, id: 'user-1' }, source: 'portal' as const };

describe('payout write repository', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		mockCreateManyAndReturn.mockResolvedValue([{ id: 'payout-1' }, { id: 'payout-2' }]);
		mockUpdate.mockResolvedValue({ id: 'payout-1' });
	});

	test('maps payout-process previews to persistence fields', async () => {
		const preview: PreviewPayout = {
			recipientId: 'recipient-1',
			amount: 250,
			amountChf: 10,
			currency: Currency.SLE,
			status: PayoutStatus.paid,
			paymentAt: new Date('2026-09-01T00:00:00.000Z'),
			phoneNumber: '+23212345678',
			firstName: 'Ada',
			lastName: 'Lovelace',
		};

		await createPayoutProcessPayouts(audit, [preview]);

		expect(mockCreateManyAndReturn).toHaveBeenCalledWith({
			data: [
				{
					recipientId: 'recipient-1',
					amount: 250,
					amountChf: 10,
					currency: Currency.SLE,
					status: PayoutStatus.paid,
					paymentAt: new Date('2026-09-01T00:00:00.000Z'),
					phoneNumber: '+23212345678',
					comments: null,
				},
			],
			select: { id: true },
		});
	});

	test('stores one audit event per created payout', async () => {
		await createPayoutProcessPayouts(audit, []);

		expect(mockCreateAuditEvents).toHaveBeenCalledTimes(1);
		expect(mockCreateAuditEvents).toHaveBeenCalledWith({
			data: [
				expect.objectContaining({
					entityType: 'payout',
					entityId: 'payout-1',
					entityName: 'SLE 250 2026-09-01',
					action: 'create',
					actorId: 'user-1',
				}),
				expect.objectContaining({ entityType: 'payout', entityId: 'payout-2', action: 'create', actorId: 'user-1' }),
			],
		});
	});

	const payoutInput = {
		id: 'payout-1',
		recipientId: 'recipient-1',
		amount: 250,
		amountChf: 10,
		currency: Currency.SLE,
		status: PayoutStatus.paid,
		paymentAt: new Date('2026-09-01T00:00:00.000Z'),
		phoneNumber: null,
		comments: null,
	};

	test.each([
		{
			name: 'updatePayout',
			update: () => updatePayout(audit, payoutInput),
			startsToCount: [{ status: PayoutStatus.failed }, { recipientId: { not: 'recipient-1' } }],
		},
		{
			name: 'updatePayoutStatus',
			update: () => updatePayoutStatus(audit, 'payout-1', PayoutStatus.confirmed),
			startsToCount: [{ status: PayoutStatus.failed }],
		},
		{
			name: 'updatePayoutStatusByRecipient',
			update: () => updatePayoutStatusByRecipient(audit, 'payout-1', PayoutStatus.confirmed, null),
			startsToCount: [{ status: PayoutStatus.failed }],
		},
	])('$name locks and dates a payout that starts to count before overwriting it', async ({ update, startsToCount }) => {
		const anyDate: unknown = expect.any(Date);

		await update();

		expect(mockUpdateMany).toHaveBeenNthCalledWith(1, { where: { id: 'payout-1' }, data: { updatedAt: anyDate } });
		expect(mockUpdateMany).toHaveBeenNthCalledWith(2, {
			where: { id: 'payout-1', OR: startsToCount },
			data: { countsSince: anyDate },
		});
		expect(mockUpdateMany.mock.invocationCallOrder[1]).toBeLessThan(mockUpdate.mock.invocationCallOrder[0]);
	});

	test('does not date a payout that is saved as failed', async () => {
		await updatePayout(audit, { ...payoutInput, status: PayoutStatus.failed });

		expect(mockUpdateMany).not.toHaveBeenCalled();
	});
});
