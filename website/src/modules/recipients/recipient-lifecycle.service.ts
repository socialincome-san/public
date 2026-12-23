import { PayoutInterval } from '@/generated/prisma/enums';
import { resultFail, resultOk, type Result } from '@/lib/result';
import type {
	RecipientLifecycleStatus,
	RecipientLifecycleStatusFromExpectedIntervalsInput,
	RecipientLifecycleStatusInput,
} from './recipient.types';

export const getExpectedPayoutIntervals = (
	programDurationInMonths: number,
	payoutInterval: PayoutInterval,
): Result<number> => {
	try {
		if (payoutInterval === PayoutInterval.quarterly) {
			return resultOk(Math.ceil(programDurationInMonths / 3));
		}
		if (payoutInterval === PayoutInterval.yearly) {
			return resultOk(Math.ceil(programDurationInMonths / 12));
		}

		return resultOk(programDurationInMonths);
	} catch (error) {
		console.error(error);

		return resultFail('Could not calculate expected intervals');
	}
};

export const getRecipientLifecycleStatusFromExpectedIntervals = (
	input: RecipientLifecycleStatusFromExpectedIntervalsInput,
): Result<RecipientLifecycleStatus> => {
	try {
		if (input.interruptedAt !== null && input.interruptedAt <= input.nowDate) {
			return resultOk('interrupted');
		}
		if (input.suspendedAt !== null && input.suspendedAt <= input.nowDate) {
			return resultOk('suspended');
		}
		if (input.startDate === null || input.startDate >= input.nowDate) {
			return resultOk('future');
		}
		if (input.paidOrConfirmedCount >= input.expectedIntervals) {
			return resultOk('completed');
		}

		return resultOk('active');
	} catch (error) {
		console.error(error);

		return resultFail('Could not determine recipient lifecycle status');
	}
};

export const getRecipientLifecycleStatus = (input: RecipientLifecycleStatusInput): Result<RecipientLifecycleStatus> => {
	try {
		const intervalsResult = getExpectedPayoutIntervals(input.programDurationInMonths, input.payoutInterval);
		if (!intervalsResult.success) {
			return resultFail(intervalsResult.error);
		}

		return getRecipientLifecycleStatusFromExpectedIntervals({
			startDate: input.startDate,
			suspendedAt: input.suspendedAt,
			interruptedAt: input.interruptedAt,
			paidOrConfirmedCount: input.paidOrConfirmedCount,
			expectedIntervals: intervalsResult.data,
			nowDate: input.nowDate,
		});
	} catch (error) {
		console.error(error);

		return resultFail('Could not determine recipient lifecycle status');
	}
};
