import { CountryCode, PayoutProcess, PayoutStatus, ProgramPermission } from '@/generated/prisma/enums';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { stringifyCsvLines } from '@/lib/utils/csv';
import { now } from '@/lib/utils/now';
import { getLatestRates } from '@/modules/exchange-rates/exchange-rate.service';
import {
	getMobileMoneyProviderIdsByPayoutProcess,
	getMobileMoneyProviderPayoutProcess,
	getPayoutProcessOverviewOptions,
} from '@/modules/mobile-money-providers/mobile-money-provider.service';
import { createPayoutProcessPayouts } from '@/modules/payouts/payout.service';
import { getAccessiblePrograms } from '@/modules/program-access/program-access.service';
import { isReadyForFirstPayoutInterval } from '@/modules/programs/program-stats.service';
import { getPayoutProcessRecipients, recipientStatusService } from '@/modules/recipients/recipient.service';
import type { PayoutProcessRecipient } from '@/modules/recipients/recipient.types';
import type { UserSession } from '@/modules/users/user.types';
import { endOfDay, format, isSameMonth } from 'date-fns';
import type { OrangeMoneyPayoutProcessInput, PayoutProcessDateInput } from './payout-process.schemas';
import type { PayoutRecipientCount, PreviewPayout, StoppedPayoutRecipient } from './payout-process.types';

type PayoutRecipients = {
	ready: PayoutProcessRecipient[];
	stopped: PayoutProcessRecipient[];
};

const DEFAULT_PHONE_DIGITS = 8;
const LIBERIA_PHONE_DIGITS = 9;
const ORANGE_PROVIDER_ERROR = 'Mobile money provider is not configured for Orange Money CSV upload';
const TELECEL_PROVIDER_ERROR = 'No mobile money providers are configured for Telecel CSV upload';

export const buildOrangeRegistrationCsv = (recipients: PayoutProcessRecipient[]): Result<string> => {
	try {
		const rows: string[][] = [['Mobile Number*', 'Unique Code*', 'User Type*']];

		for (const recipient of recipients) {
			rows.push([formatOrangePhone(recipient), recipient.paymentInformation?.code ?? 'NO_CODE', 'subscriber']);
		}

		return resultOk(stringifyCsvLines(rows));
	} catch (error) {
		console.error('Could not build Orange Money registration CSV', { error });

		return resultFail('Could not generate registration CSV');
	}
};

export const buildOrangePayoutCsv = (recipients: PayoutProcessRecipient[], selectedDate: Date): Result<string> => {
	try {
		const monthLabel = format(selectedDate, 'MMMM yyyy');
		const rows: string[][] = [
			['Mobile Number*', 'Amount*', 'First Name', 'Last Name', 'Id Number', 'Remarks*', 'User Type*'],
		];

		for (const recipient of recipients) {
			rows.push([
				formatOrangePhone(recipient),
				recipient.program.payoutPerInterval.toString(),
				recipient.contact.firstName,
				recipient.contact.lastName,
				recipient.paymentInformation?.code ?? 'NO_CODE',
				`Social Income ${monthLabel}`,
				'subscriber',
			]);
		}

		return resultOk(stringifyCsvLines(rows));
	} catch (error) {
		console.error('Could not build Orange Money payout CSV', { error });

		return resultFail('Could not generate payout CSV');
	}
};

export const buildTelecelPayoutCsv = (recipients: PayoutProcessRecipient[]): Result<string> => {
	try {
		const rows: string[][] = [['MSISDN', 'Amount', 'Telco']];

		for (const recipient of recipients) {
			const phone = recipient.paymentInformation?.phone?.number ?? 'NO_PHONE';
			const providerName = recipient.paymentInformation?.mobileMoneyProvider?.name ?? '';
			rows.push([phone.replace(/^\+/, ''), recipient.program.payoutPerInterval.toString(), providerName]);
		}

		return resultOk(stringifyCsvLines(rows));
	} catch (error) {
		console.error('Could not build Telecel payout CSV', { error });

		return resultFail('Could not generate payout CSV');
	}
};

export const generateOrangeRegistrationCsv = async (
	userId: string,
	input: OrangeMoneyPayoutProcessInput,
): Promise<Result<string>> => {
	const recipientsResult = await getOrangeRecipients(userId, input.mobileMoneyProviderId, input.selectedDate);
	if (!recipientsResult.success) {
		return resultFail(recipientsResult.error);
	}

	return buildOrangeRegistrationCsv(recipientsResult.data.ready);
};

export const generateOrangePayoutCsv = async (
	userId: string,
	input: OrangeMoneyPayoutProcessInput,
): Promise<Result<string>> => {
	const recipientsResult = await getOrangeRecipients(userId, input.mobileMoneyProviderId, input.selectedDate);
	if (!recipientsResult.success) {
		return resultFail(recipientsResult.error);
	}

	return buildOrangePayoutCsv(recipientsResult.data.ready, input.selectedDate);
};

export const previewOrangeCurrentMonthPayouts = async (
	userId: string,
	input: OrangeMoneyPayoutProcessInput,
): Promise<Result<PreviewPayout[]>> => {
	const recipientsResult = await getOrangeRecipients(userId, input.mobileMoneyProviderId, input.selectedDate);
	if (!recipientsResult.success) {
		return resultFail(recipientsResult.error);
	}

	return previewCurrentMonthPayouts(recipientsResult.data.ready, input.selectedDate);
};

export const generateOrangeCurrentMonthPayouts = async (
	session: UserSession,
	input: OrangeMoneyPayoutProcessInput,
): Promise<Result<string>> => {
	const recipientsResult = await getOrangeRecipients(session.id, input.mobileMoneyProviderId, input.selectedDate);
	if (!recipientsResult.success) {
		return resultFail(recipientsResult.error);
	}

	return generateCurrentMonthPayouts(session, recipientsResult.data, input.selectedDate);
};

export const generateTelecelPayoutCsv = async (userId: string, input: PayoutProcessDateInput): Promise<Result<string>> => {
	const recipientsResult = await getTelecelRecipients(userId, input.selectedDate);
	if (!recipientsResult.success) {
		return resultFail(recipientsResult.error);
	}

	return buildTelecelPayoutCsv(recipientsResult.data.ready);
};

export const previewTelecelCurrentMonthPayouts = async (
	userId: string,
	input: PayoutProcessDateInput,
): Promise<Result<PreviewPayout[]>> => {
	const recipientsResult = await getTelecelRecipients(userId, input.selectedDate);
	if (!recipientsResult.success) {
		return resultFail(recipientsResult.error);
	}

	return previewCurrentMonthPayouts(recipientsResult.data.ready, input.selectedDate);
};

export const generateTelecelCurrentMonthPayouts = async (
	session: UserSession,
	input: PayoutProcessDateInput,
): Promise<Result<string>> => {
	const recipientsResult = await getTelecelRecipients(session.id, input.selectedDate);
	if (!recipientsResult.success) {
		return resultFail(recipientsResult.error);
	}

	return generateCurrentMonthPayouts(session, recipientsResult.data, input.selectedDate);
};

export const getPayoutRecipientCounts = async (
	userId: string,
	input: PayoutProcessDateInput,
): Promise<Result<Record<string, PayoutRecipientCount>>> => {
	const optionsResult = await getPayoutProcessOverviewOptions();
	if (!optionsResult.success) {
		return resultFail(optionsResult.error);
	}

	const counts: Record<string, PayoutRecipientCount> = {};
	for (const option of optionsResult.data) {
		const recipientsResult =
			option.kind === 'telecel_csv'
				? await getTelecelRecipients(userId, input.selectedDate)
				: await getOrangeRecipients(userId, option.id, input.selectedDate);
		if (!recipientsResult.success) {
			return resultFail(recipientsResult.error);
		}

		const { ready, stopped } = recipientsResult.data;
		counts[option.id] = {
			ready: withoutCurrentMonthPayout(ready, input.selectedDate).length,
			stopped: withoutCurrentMonthPayout(stopped, input.selectedDate).map(toStoppedPayoutRecipient),
		};
	}

	return resultOk(counts);
};

const getOrangeRecipients = async (
	userId: string,
	mobileMoneyProviderId: string,
	referenceDate: Date,
): Promise<Result<PayoutRecipients>> => {
	const providerResult = await getMobileMoneyProviderPayoutProcess(mobileMoneyProviderId);
	if (!providerResult.success) {
		return resultFail(providerResult.error);
	}
	if (providerResult.data !== PayoutProcess.orange_money_csv) {
		return resultFail(ORANGE_PROVIDER_ERROR);
	}

	return getRecipientsReadyForPayout(userId, [mobileMoneyProviderId], referenceDate);
};

const getTelecelRecipients = async (userId: string, referenceDate: Date): Promise<Result<PayoutRecipients>> => {
	const providersResult = await getMobileMoneyProviderIdsByPayoutProcess(PayoutProcess.telecel_csv);
	if (!providersResult.success) {
		return resultFail(providersResult.error);
	}
	if (providersResult.data.length === 0) {
		return resultFail(TELECEL_PROVIDER_ERROR);
	}

	return getRecipientsReadyForPayout(userId, providersResult.data, referenceDate);
};

const getRecipientsReadyForPayout = async (
	userId: string,
	providerIds: string[],
	referenceDate: Date,
): Promise<Result<PayoutRecipients>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const operatorPrograms = accessResult.data.filter(({ permission }) => permission === ProgramPermission.operator);
		if (operatorPrograms.length === 0) {
			return resultFail('No accessible programs found');
		}

		const readyProgramIds: string[] = [];
		const otherProgramIds: string[] = [];
		for (const { programId } of operatorPrograms) {
			const readinessResult = await isReadyForFirstPayoutInterval(programId);
			const isReady = readinessResult.success && readinessResult.data;
			(isReady ? readyProgramIds : otherProgramIds).push(programId);
		}

		const recipientsResult = await getPayoutProcessRecipients(readyProgramIds, providerIds);
		if (!recipientsResult.success) {
			return resultFail(recipientsResult.error);
		}
		// A program is not ready once all its recipients have stopped, but they still have to be named
		const otherRecipientsResult =
			otherProgramIds.length > 0 ? await getPayoutProcessRecipients(otherProgramIds, providerIds) : resultOk([]);
		if (!otherRecipientsResult.success) {
			return resultFail(otherRecipientsResult.error);
		}

		const eligibleRecipients = recipientsResult.data.filter((recipient) => isEligibleOn(recipient, referenceDate));
		const otherEligibleRecipients = otherRecipientsResult.data.filter((recipient) => isEligibleOn(recipient, referenceDate));
		// The selected date can be in the past, so separate recipients stopped since then.
		// Stop dates are stored at noon, so one dated today counts for the whole day.
		const today = endOfDay(now());

		return resultOk({
			ready: eligibleRecipients.filter((recipient) => !isStoppedOn(recipient, today)),
			stopped: [...eligibleRecipients, ...otherEligibleRecipients].filter((recipient) => isStoppedOn(recipient, today)),
		});
	} catch (error) {
		console.error('Could not fetch payout recipients', { userId, error });

		return resultFail('Could not fetch payout recipients');
	}
};

const isEligibleOn = (recipient: PayoutProcessRecipient, date: Date): boolean => {
	const paidCountResult = recipientStatusService.countPaidOrConfirmedPayouts(recipient.payouts);
	if (!paidCountResult.success) {
		return false;
	}

	const eligibilityResult = recipientStatusService.isRecipientEligibleForPayout({
		startDate: recipient.startDate,
		suspendedAt: recipient.suspendedAt,
		interruptedAt: recipient.interruptedAt,
		paidOrConfirmedCount: paidCountResult.data,
		programDurationInMonths: recipient.program.programDurationInMonths,
		payoutInterval: recipient.program.payoutInterval,
		nowDate: date,
	});

	return eligibilityResult.success && eligibilityResult.data;
};

const isStoppedOn = ({ suspendedAt, interruptedAt }: PayoutProcessRecipient, date: Date): boolean =>
	(suspendedAt !== null && suspendedAt <= date) || (interruptedAt !== null && interruptedAt <= date);

const withoutCurrentMonthPayout = (recipients: PayoutProcessRecipient[], selectedDate: Date): PayoutProcessRecipient[] =>
	recipients.filter((recipient) => !recipient.payouts.some((payout) => isSameMonth(payout.paymentAt, selectedDate)));

const previewCurrentMonthPayouts = async (
	recipients: PayoutProcessRecipient[],
	selectedDate: Date,
): Promise<Result<PreviewPayout[]>> => {
	const unpaidRecipients = withoutCurrentMonthPayout(recipients, selectedDate);
	if (unpaidRecipients.length === 0) {
		return resultOk([]);
	}

	try {
		const exchangeRateResult = await getLatestRates();
		if (!exchangeRateResult.success) {
			return resultFail(exchangeRateResult.error);
		}

		const rates = exchangeRateResult.data;

		return resultOk(
			unpaidRecipients.map((recipient) => {
				const rateCurrency = rates[recipient.program.payoutCurrency];
				const rateChf = rates.CHF;
				const amountChf = rateCurrency && rateChf ? (recipient.program.payoutPerInterval / rateCurrency) * rateChf : null;

				return {
					recipientId: recipient.id,
					firstName: recipient.contact.firstName,
					lastName: recipient.contact.lastName,
					phoneNumber: recipient.paymentInformation?.phone?.number ?? 'NO_PHONE',
					currency: recipient.program.payoutCurrency,
					amount: recipient.program.payoutPerInterval,
					amountChf,
					paymentAt: selectedDate,
					status: PayoutStatus.paid,
				};
			}),
		);
	} catch (error) {
		console.error('Could not preview payouts', { error });

		return resultFail('Could not preview payouts');
	}
};

const generateCurrentMonthPayouts = async (
	session: UserSession,
	{ ready, stopped }: PayoutRecipients,
	selectedDate: Date,
): Promise<Result<string>> => {
	const previewResult = await previewCurrentMonthPayouts(ready, selectedDate);
	if (!previewResult.success) {
		return resultFail(previewResult.error);
	}

	const stoppedNotice = buildStoppedNotice(withoutCurrentMonthPayout(stopped, selectedDate));
	if (previewResult.data.length === 0) {
		return resultOk(`No payouts to create for this month${stoppedNotice}`);
	}

	const createResult = await createPayoutProcessPayouts(session, previewResult.data, selectedDate);
	if (!createResult.success) {
		return resultFail(createResult.error);
	}

	const { createdCount, skippedCount } = createResult.data;
	const monthLabel = format(selectedDate, 'yyyy-MM');
	if (createdCount === 0) {
		return resultOk(`No new payouts to create for ${monthLabel}.${stoppedNotice}`);
	}

	return resultOk(
		skippedCount > 0
			? `Created ${createdCount} payouts for ${monthLabel} (${skippedCount} already existed).${stoppedNotice}`
			: `Created ${createdCount} payouts for ${monthLabel}.${stoppedNotice}`,
	);
};

const toStoppedPayoutRecipient = ({ id, contact, paymentInformation }: PayoutProcessRecipient): StoppedPayoutRecipient => ({
	id,
	name: `${contact.firstName} ${contact.lastName}`,
	phoneNumber: paymentInformation?.phone?.number ?? 'NO_PHONE',
});

const buildStoppedNotice = (recipients: PayoutProcessRecipient[]): string => {
	if (recipients.length === 0) {
		return '';
	}

	const lines = recipients.map(toStoppedPayoutRecipient).map(({ name, phoneNumber }) => `- ${name} (${phoneNumber})`);

	return [
		'',
		'',
		'Not recorded, because suspended or interrupted since the payout date:',
		...lines,
		'If they were already paid, add their payout manually.',
	].join('\n');
};

const formatOrangePhone = (recipient: PayoutProcessRecipient): string => {
	const phone = recipient.paymentInformation?.phone?.number;
	if (!phone) {
		return 'NO_PHONE';
	}

	return recipient.program.payoutCountryCode === CountryCode.LR
		? `0${phone.slice(-LIBERIA_PHONE_DIGITS)}`
		: phone.slice(-DEFAULT_PHONE_DIGITS);
};
