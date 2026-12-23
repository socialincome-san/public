import {
	CountryCode,
	Currency,
	PayoutInterval,
	PayoutProcess,
	PayoutStatus,
	ProgramPermission,
	UserRole,
} from '@/generated/prisma/enums';
import { getLatestRates } from '@/modules/exchange-rates/exchange-rate.service';
import {
	getMobileMoneyProviderPayoutProcess,
	getPayoutProcessOverviewOptions,
} from '@/modules/mobile-money-providers/mobile-money-provider.service';
import { createPayoutProcessPayouts } from '@/modules/payouts/payout.service';
import { getAccessiblePrograms } from '@/modules/program-access/program-access.service';
import { isReadyForFirstPayoutInterval } from '@/modules/programs/program-stats.service';
import { getPayoutProcessRecipients, recipientStatusService } from '@/modules/recipients/recipient.service';
import type { PayoutProcessRecipient } from '@/modules/recipients/recipient.types';
import type { UserSession } from '@/modules/users/user.types';
import {
	buildOrangePayoutCsv,
	buildOrangeRegistrationCsv,
	buildTelecelPayoutCsv,
	generateOrangeCurrentMonthPayouts,
	generateOrangePayoutCsv,
	generateOrangeRegistrationCsv,
	getPayoutRecipientCounts,
	previewOrangeCurrentMonthPayouts,
} from './payout-process.service';

jest.mock('@/lib/utils/now', () => ({ now: () => new Date('2026-12-08T08:00:00.000Z') }));
jest.mock('@/modules/exchange-rates/exchange-rate.service', () => ({
	getLatestRates: jest.fn(),
}));
jest.mock('@/modules/mobile-money-providers/mobile-money-provider.service', () => ({
	getMobileMoneyProviderIdsByPayoutProcess: jest.fn(),
	getMobileMoneyProviderPayoutProcess: jest.fn(),
	getPayoutProcessOverviewOptions: jest.fn(),
}));
jest.mock('@/modules/payouts/payout.service', () => ({
	createPayoutProcessPayouts: jest.fn(),
}));
jest.mock('@/modules/program-access/program-access.service', () => ({
	getAccessiblePrograms: jest.fn(),
}));
jest.mock('@/modules/programs/program-stats.service', () => ({
	isReadyForFirstPayoutInterval: jest.fn(),
}));
jest.mock('@/modules/recipients/recipient.service', () => ({
	getPayoutProcessRecipients: jest.fn(),
	recipientStatusService: {
		countPaidOrConfirmedPayouts: jest.fn(),
		isRecipientEligibleForPayout: jest.fn(),
	},
}));

const user: UserSession = {
	type: 'user',
	id: 'user-1',
	gender: null,
	email: null,
	firstName: 'Max',
	lastName: 'Operator',
	language: null,
	street: null,
	number: null,
	city: null,
	zip: null,
	country: null,
	role: UserRole.user,
	activeOrganization: null,
	organizations: [],
	programs: [],
	hasAnyOperatorProgramAccess: true,
};

const createRecipient = (
	payoutCountryCode: CountryCode,
	phoneNumber: string | null,
	payouts: PayoutProcessRecipient['payouts'] = [],
): PayoutProcessRecipient => ({
	id: `recipient-${payoutCountryCode}-${phoneNumber ?? 'none'}`,
	startDate: new Date('2025-01-01T12:00:00.000Z'),
	suspendedAt: null,
	interruptedAt: null,
	contact: { firstName: 'Amie', lastName: 'Kamara' },
	paymentInformation: {
		code: 'PI-1',
		phone: phoneNumber ? { number: phoneNumber } : null,
		mobileMoneyProvider: { name: 'Orange Money' },
	},
	program: {
		payoutPerInterval: 6500,
		payoutCurrency: Currency.LRD,
		payoutCountryCode,
		programDurationInMonths: 36,
		payoutInterval: PayoutInterval.monthly,
	},
	payouts,
});

describe('payout process CSV formatting', () => {
	it('exports the last 8 digits for Sierra Leone Orange Money registration', () => {
		const result = buildOrangeRegistrationCsv([createRecipient(CountryCode.SL, '+23231000001')]);

		expect(result).toEqual(expect.objectContaining({ success: true }));
		if (result.success) {
			expect(result.data.split('\n')[1]).toBe('31000001,PI-1,subscriber');
		}
	});

	it('exports a Liberia Orange Money number with a leading zero', () => {
		const result = buildOrangeRegistrationCsv([createRecipient(CountryCode.LR, '+231770000001')]);

		expect(result).toEqual(expect.objectContaining({ success: true }));
		if (result.success) {
			expect(result.data.split('\n')[1]).toBe('0770000001,PI-1,subscriber');
		}
	});

	it('preserves Orange Money payout columns and remarks', () => {
		const result = buildOrangePayoutCsv(
			[createRecipient(CountryCode.LR, '+231770000001')],
			new Date('2026-08-01T12:00:00.000Z'),
		);

		expect(result).toEqual(expect.objectContaining({ success: true }));
		if (result.success) {
			expect(result.data.split('\n')[1]).toBe('0770000001,6500,Amie,Kamara,PI-1,Social Income August 2026,subscriber');
		}
	});

	it('keeps the Orange Money NO_PHONE placeholder', () => {
		const result = buildOrangeRegistrationCsv([createRecipient(CountryCode.LR, null)]);

		expect(result).toEqual(expect.objectContaining({ success: true }));
		if (result.success) {
			expect(result.data.split('\n')[1]).toBe('NO_PHONE,PI-1,subscriber');
		}
	});

	it('formats Telecel MSISDN, amount, and provider columns', () => {
		const result = buildTelecelPayoutCsv([createRecipient(CountryCode.SL, '+23231000001')]);

		expect(result).toEqual(expect.objectContaining({ success: true }));
		if (result.success) {
			expect(result.data).toBe('MSISDN,Amount,Telco\n23231000001,6500,Orange Money');
		}
	});
});

describe('payout process orchestration', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.mocked(getMobileMoneyProviderPayoutProcess).mockResolvedValue({
			success: true,
			data: PayoutProcess.orange_money_csv,
		});
		jest.mocked(getAccessiblePrograms).mockResolvedValue({
			success: true,
			data: [
				{
					programId: 'program-1',
					programName: 'Program',
					permission: ProgramPermission.operator,
				},
			],
		});
		jest.mocked(isReadyForFirstPayoutInterval).mockResolvedValue({ success: true, data: true });
		jest.mocked(recipientStatusService.countPaidOrConfirmedPayouts).mockReturnValue({
			success: true,
			data: 0,
		});
		jest.mocked(recipientStatusService.isRecipientEligibleForPayout).mockReturnValue({
			success: true,
			data: true,
		});
	});

	it('counts only recipients without a payout in the selected month', async () => {
		const selectedDate = new Date('2026-08-15T12:00:00.000Z');
		jest.mocked(getPayoutProcessOverviewOptions).mockResolvedValue({
			success: true,
			data: [
				{
					kind: 'mobile_money_provider',
					id: 'orange-1',
					name: 'Orange Money',
					payoutProcess: PayoutProcess.orange_money_csv,
				},
			],
		});
		jest.mocked(getPayoutProcessRecipients).mockResolvedValue({
			success: true,
			data: [
				createRecipient(CountryCode.SL, '+23231000001'),
				createRecipient(CountryCode.SL, '+23231000002', [
					{ paymentAt: new Date('2026-08-01T12:00:00.000Z'), status: PayoutStatus.paid },
				]),
			],
		});

		await expect(getPayoutRecipientCounts('user-1', { selectedDate })).resolves.toEqual({
			success: true,
			data: { 'orange-1': { ready: 1, stopped: [] } },
			status: undefined,
		});
	});

	it('counts recipients stopped since the selected date separately', async () => {
		jest.mocked(getPayoutProcessOverviewOptions).mockResolvedValue({
			success: true,
			data: [
				{
					kind: 'mobile_money_provider',
					id: 'orange-1',
					name: 'Orange Money',
					payoutProcess: PayoutProcess.orange_money_csv,
				},
			],
		});
		const suspendedAt = new Date('2026-12-01T12:00:00.000Z');
		const stopped = { ...createRecipient(CountryCode.SL, '+23231000001'), suspendedAt };
		jest.mocked(getPayoutProcessRecipients).mockResolvedValue({
			success: true,
			data: [
				stopped,
				{
					...createRecipient(CountryCode.SL, '+23231000002', [
						{ paymentAt: new Date('2026-11-15T12:00:00.000Z'), status: PayoutStatus.paid },
					]),
					suspendedAt,
				},
			],
		});

		await expect(
			getPayoutRecipientCounts('user-1', { selectedDate: new Date('2026-11-15T12:00:00.000Z') }),
		).resolves.toEqual(
			expect.objectContaining({
				data: {
					'orange-1': {
						ready: 0,
						stopped: [{ id: stopped.id, name: 'Amie Kamara', phoneNumber: '+23231000001' }],
					},
				},
			}),
		);
	});

	it('names stopped recipients of a program that is not ready, without paying its other recipients', async () => {
		jest.mocked(isReadyForFirstPayoutInterval).mockResolvedValue({ success: true, data: false });
		const active = createRecipient(CountryCode.SL, '+23231000001');
		const stopped = {
			...createRecipient(CountryCode.SL, '+23231000002'),
			suspendedAt: new Date('2026-12-01T12:00:00.000Z'),
		};
		jest
			.mocked(getPayoutProcessRecipients)
			.mockImplementation(async (programIds) =>
				Promise.resolve({ success: true, data: programIds.includes('program-1') ? [active, stopped] : [] }),
			);
		jest.mocked(getLatestRates).mockResolvedValue({ success: true, data: { [Currency.CHF]: 1 } });

		const input = { mobileMoneyProviderId: 'orange-1', selectedDate: new Date('2026-11-15T12:00:00.000Z') };
		const csvResult = await generateOrangePayoutCsv('user-1', input);
		const generateResult = await generateOrangeCurrentMonthPayouts(user, input);

		expect(csvResult).toEqual(expect.objectContaining({ success: true }));
		expect(generateResult).toEqual(expect.objectContaining({ success: true }));
		if (csvResult.success && generateResult.success) {
			expect(csvResult.data.split('\n')).toHaveLength(1);
			expect(generateResult.data).toContain('No payouts to create for this month');
			expect(generateResult.data).toContain('Amie Kamara (+23231000002)');
			expect(generateResult.data).not.toContain('+23231000001');
		}
	});

	it('selects the same recipients for the registration and payout CSV on the selected date', async () => {
		const selectedDate = new Date('2026-12-15T12:00:00.000Z');
		const startsBeforePayout = {
			...createRecipient(CountryCode.SL, '+23231000001'),
			startDate: new Date('2026-12-10T12:00:00.000Z'),
		};
		const startsAfterPayout = {
			...createRecipient(CountryCode.SL, '+23231000002'),
			startDate: new Date('2026-12-20T12:00:00.000Z'),
		};
		jest.mocked(getPayoutProcessRecipients).mockResolvedValue({
			success: true,
			data: [startsBeforePayout, startsAfterPayout],
		});
		jest
			.mocked(recipientStatusService.isRecipientEligibleForPayout)
			.mockImplementation(({ startDate, nowDate }) => ({ success: true, data: startDate !== null && startDate < nowDate }));

		const input = { mobileMoneyProviderId: 'orange-1', selectedDate };
		const registrationResult = await generateOrangeRegistrationCsv('user-1', input);
		const payoutResult = await generateOrangePayoutCsv('user-1', input);

		expect(registrationResult).toEqual(expect.objectContaining({ success: true }));
		expect(payoutResult).toEqual(expect.objectContaining({ success: true }));
		if (registrationResult.success && payoutResult.success) {
			const getPhones = (csv: string) =>
				csv
					.split('\n')
					.slice(1)
					.map((line) => line.split(',')[0]);
			expect(getPhones(registrationResult.data)).toEqual(['31000001']);
			expect(getPhones(payoutResult.data)).toEqual(['31000001']);
		}
	});

	it.each([
		['suspendedAt', '2026-12-01T12:00:00.000Z'],
		['interruptedAt', '2026-12-01T12:00:00.000Z'],
		['suspendedAt', '2026-12-08T12:00:00.000Z'],
	] as const)(
		'excludes recipients whose %s (%s) is after the selected date but not after today',
		async (field, stoppedAt) => {
			const active = createRecipient(CountryCode.SL, '+23231000001');
			const stopped = {
				...createRecipient(CountryCode.SL, '+23231000002'),
				[field]: new Date(stoppedAt),
			};
			jest.mocked(getPayoutProcessRecipients).mockResolvedValue({ success: true, data: [active, stopped] });
			jest.mocked(getLatestRates).mockResolvedValue({
				success: true,
				data: { [Currency.LRD]: 200, [Currency.CHF]: 1 },
			});

			const input = { mobileMoneyProviderId: 'orange-1', selectedDate: new Date('2026-11-15T12:00:00.000Z') };
			const registrationResult = await generateOrangeRegistrationCsv('user-1', input);
			const payoutResult = await generateOrangePayoutCsv('user-1', input);
			const previewResult = await previewOrangeCurrentMonthPayouts('user-1', input);

			expect(registrationResult).toEqual(expect.objectContaining({ success: true }));
			expect(payoutResult).toEqual(expect.objectContaining({ success: true }));
			expect(previewResult).toEqual(expect.objectContaining({ success: true }));
			if (registrationResult.success && payoutResult.success && previewResult.success) {
				expect(registrationResult.data).toContain('31000001');
				expect(registrationResult.data).not.toContain('31000002');
				expect(payoutResult.data).toContain('31000001');
				expect(payoutResult.data).not.toContain('31000002');
				expect(previewResult.data.map(({ recipientId }) => recipientId)).toEqual([active.id]);
			}
		},
	);

	it('names recipients stopped since the selected date instead of recording their payout', async () => {
		const active = createRecipient(CountryCode.SL, '+23231000001');
		const stopped = {
			...createRecipient(CountryCode.SL, '+23231000002'),
			suspendedAt: new Date('2026-12-01T12:00:00.000Z'),
		};
		const stoppedAndRecorded = {
			...createRecipient(CountryCode.SL, '+23231000003', [
				{ paymentAt: new Date('2026-11-15T12:00:00.000Z'), status: PayoutStatus.paid },
			]),
			suspendedAt: new Date('2026-12-01T12:00:00.000Z'),
		};
		jest.mocked(getPayoutProcessRecipients).mockResolvedValue({
			success: true,
			data: [active, stopped, stoppedAndRecorded],
		});
		jest.mocked(getLatestRates).mockResolvedValue({
			success: true,
			data: { [Currency.LRD]: 200, [Currency.CHF]: 1 },
		});
		jest.mocked(createPayoutProcessPayouts).mockResolvedValue({
			success: true,
			data: { createdCount: 1, skippedCount: 0 },
		});

		const selectedDate = new Date('2026-11-15T12:00:00.000Z');
		const result = await generateOrangeCurrentMonthPayouts(user, { mobileMoneyProviderId: 'orange-1', selectedDate });

		expect(createPayoutProcessPayouts).toHaveBeenCalledWith(
			user,
			[expect.objectContaining({ recipientId: active.id })],
			selectedDate,
		);
		expect(result).toEqual(expect.objectContaining({ success: true }));
		if (result.success) {
			expect(result.data).toContain('Created 1 payouts for 2026-11.');
			expect(result.data).toContain('Amie Kamara (+23231000002)');
			expect(result.data).not.toContain('+23231000003');
		}
	});

	it('names stopped recipients without exchange rates when all other payouts are already recorded', async () => {
		const recorded = createRecipient(CountryCode.SL, '+23231000001', [
			{ paymentAt: new Date('2026-11-15T12:00:00.000Z'), status: PayoutStatus.paid },
		]);
		const stopped = {
			...createRecipient(CountryCode.SL, '+23231000002'),
			suspendedAt: new Date('2026-12-01T12:00:00.000Z'),
		};
		jest.mocked(getPayoutProcessRecipients).mockResolvedValue({ success: true, data: [recorded, stopped] });
		jest.mocked(getLatestRates).mockResolvedValue({ success: false, error: 'No exchange rates' });

		const result = await generateOrangeCurrentMonthPayouts(user, {
			mobileMoneyProviderId: 'orange-1',
			selectedDate: new Date('2026-11-15T12:00:00.000Z'),
		});

		expect(getLatestRates).not.toHaveBeenCalled();
		expect(createPayoutProcessPayouts).not.toHaveBeenCalled();
		expect(result).toEqual(expect.objectContaining({ success: true }));
		if (result.success) {
			expect(result.data).toContain('No payouts to create for this month');
			expect(result.data).toContain('Amie Kamara (+23231000002)');
		}
	});

	it('converts preview amounts to CHF using the latest rates', async () => {
		const selectedDate = new Date('2026-08-15T12:00:00.000Z');
		jest.mocked(getPayoutProcessRecipients).mockResolvedValue({
			success: true,
			data: [createRecipient(CountryCode.LR, '+231770000001')],
		});
		jest.mocked(getLatestRates).mockResolvedValue({
			success: true,
			data: { [Currency.LRD]: 200, [Currency.CHF]: 1 },
		});

		const result = await previewOrangeCurrentMonthPayouts('user-1', {
			mobileMoneyProviderId: 'orange-1',
			selectedDate,
		});

		expect(result).toEqual(expect.objectContaining({ success: true }));
		if (result.success) {
			expect(result.data[0]?.amountChf).toBe(32.5);
		}
	});
});
