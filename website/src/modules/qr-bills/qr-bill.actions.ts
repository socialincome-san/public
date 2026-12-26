'use server';

import { resultFail, type Result } from '@/lib/result';
import { getSessionByType } from '@/modules/auth/session.service';
import type { ContributorRecord } from '@/modules/contributors/contributor.types';
import type {
	DownloadQrBillPdfResult,
	QrBillDisplay,
	QrBillOnboardingPrefill,
	WizardQrBillResult,
} from '@/modules/qr-bills/qr-bill.types';
import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import {
	createWizardPendingContributionSchema,
	createWizardQrBillSchema,
	downloadWizardQrBillPdfSchema,
	getQrOnboardingPrefillSchema,
	subscriptionQrBillSchema,
	updateContributorAfterQrPaymentSchema,
	updateContributorReferralAfterQrPaymentSchema,
	type WizardDonationContextInput,
} from './qr-bill.schemas';
import {
	createPendingContributionFromWizard,
	createWizardQrBill,
	downloadSubscriptionQrBillPdf,
	downloadWizardQrBillPdf,
	getOnboardingPrefill,
	getSubscriptionQrBillDisplay,
	updateContributorAfterQrPayment,
	updateReferralAfterQrPayment,
} from './qr-bill.service';

export const createWizardQrBillAction = async (input: unknown): Promise<Result<WizardQrBillResult>> => {
	const parsed = createWizardQrBillSchema.safeParse(input);
	if (!parsed.success) {
		logInvalidInput('createWizardQrBill', parsed.error);

		return resultFail('Invalid QR bill request');
	}

	const contributorId = await readOptionalContributorId();

	return logFailure('createWizardQrBill', await createWizardQrBill(parsed.data, contributorId), {
		...describeWizardContext(parsed.data.wizardContext),
		currency: parsed.data.currency,
		signedIn: contributorId !== undefined,
	});
};

export const createWizardPendingContributionAction = async (input: unknown): Promise<Result<string>> => {
	const parsed = createWizardPendingContributionSchema.safeParse(input);
	if (!parsed.success) {
		logInvalidInput('createWizardPendingContribution', parsed.error);

		return resultFail('Invalid pending contribution request');
	}

	const contributorId = await readOptionalContributorId();
	const result = logFailure(
		'createWizardPendingContribution',
		await createPendingContributionFromWizard(parsed.data, contributorId),
		{
			...describeWizardContext(parsed.data.wizardContext),
			currency: parsed.data.currency,
			contributorReferenceId: parsed.data.userData.paymentReferenceId,
			contributionReferenceId: parsed.data.contributionReferenceId,
			signedIn: contributorId !== undefined,
		},
	);
	if (result.success) {
		revalidatePath('/dashboard');
	}

	return result;
};

export const getQrOnboardingPrefillAction = async (input: unknown): Promise<Result<QrBillOnboardingPrefill>> => {
	const parsed = getQrOnboardingPrefillSchema.safeParse(input);
	if (!parsed.success) {
		logInvalidInput('getQrOnboardingPrefill', parsed.error);

		return resultFail('Invalid QR onboarding request');
	}

	return logFailure('getQrOnboardingPrefill', await getOnboardingPrefill(parsed.data), {
		paymentReferenceId: parsed.data.paymentReferenceId,
	});
};

export const updateContributorAfterWizardQrAction = async (input: unknown): Promise<Result<ContributorRecord>> => {
	const parsed = updateContributorAfterQrPaymentSchema.safeParse(input);
	if (!parsed.success) {
		logInvalidInput('updateContributorAfterWizardQr', parsed.error);

		return resultFail('Invalid contributor QR update');
	}

	const result = logFailure('updateContributorAfterWizardQr', await updateContributorAfterQrPayment(parsed.data), {
		paymentReferenceId: parsed.data.paymentReferenceId,
	});
	if (result.success) {
		revalidatePath('/dashboard');
	}

	return result;
};

export const updateContributorReferralAfterWizardQrAction = async (input: unknown): Promise<Result<ContributorRecord>> => {
	const parsed = updateContributorReferralAfterQrPaymentSchema.safeParse(input);
	if (!parsed.success) {
		logInvalidInput('updateContributorReferralAfterWizardQr', parsed.error);

		return resultFail('Invalid contributor referral update');
	}

	const result = logFailure('updateContributorReferralAfterWizardQr', await updateReferralAfterQrPayment(parsed.data), {
		paymentReferenceId: parsed.data.paymentReferenceId,
	});
	if (result.success) {
		revalidatePath('/dashboard');
	}

	return result;
};

export const downloadQrBillPdfAction = async (input: unknown): Promise<Result<DownloadQrBillPdfResult>> => {
	const parsed = downloadWizardQrBillPdfSchema.safeParse(input);
	if (!parsed.success) {
		logInvalidInput('downloadQrBillPdf', parsed.error);

		return resultFail('Invalid QR bill PDF request');
	}

	const contributorId = await readOptionalContributorId();

	return logFailure('downloadQrBillPdf', await downloadWizardQrBillPdf(parsed.data, contributorId), {
		...describeWizardContext(parsed.data.wizardContext),
		currency: parsed.data.currency,
		contributorReferenceId: parsed.data.contributorReferenceId,
		contributionReferenceId: parsed.data.contributionReferenceId,
		signedIn: contributorId !== undefined,
	});
};

export const getSubscriptionQrBillDisplayAction = async (input: unknown): Promise<Result<QrBillDisplay>> => {
	const sessionResult = await getSessionByType('contributor');
	if (!sessionResult.success) {
		return sessionResult;
	}

	const parsed = subscriptionQrBillSchema.safeParse(
		typeof input === 'object' && input !== null && 'subscriptionId' in input ? input : { subscriptionId: input },
	);
	if (!parsed.success) {
		return resultFail('Subscription id is required.');
	}

	return logFailure(
		'getSubscriptionQrBillDisplay',
		await getSubscriptionQrBillDisplay(sessionResult.data.id, parsed.data.subscriptionId),
		{ subscriptionId: parsed.data.subscriptionId },
	);
};

export const downloadSubscriptionQrBillPdfAction = async (input: unknown): Promise<Result<DownloadQrBillPdfResult>> => {
	const sessionResult = await getSessionByType('contributor');
	if (!sessionResult.success) {
		return sessionResult;
	}

	const parsed = subscriptionQrBillSchema.safeParse(
		typeof input === 'object' && input !== null && 'subscriptionId' in input ? input : { subscriptionId: input },
	);
	if (!parsed.success) {
		return resultFail('Subscription id is required.');
	}

	return logFailure(
		'downloadSubscriptionQrBillPdf',
		await downloadSubscriptionQrBillPdf(sessionResult.data.id, parsed.data.subscriptionId),
		{ subscriptionId: parsed.data.subscriptionId },
	);
};

const readOptionalContributorId = async (): Promise<string | undefined> => {
	const sessionResult = await getSessionByType('contributor');

	return sessionResult.success ? sessionResult.data.id : undefined;
};

// Expected failures (account exists, invalid amount, ...) return without logging further down,
// so log them here to make a failed QR flow traceable in the Vercel logs. Never log the donor's email or name.
const logFailure = <T>(action: string, result: Result<T>, details: Record<string, unknown>): Result<T> => {
	if (!result.success) {
		console.warn(`QR bill action failed: ${action}`, { error: result.error, status: result.status, ...details });
	}

	return result;
};

const logInvalidInput = (action: string, error: z.ZodError) => {
	console.warn(`QR bill action got invalid input: ${action}`, {
		issues: error.issues.map((issue) => ({ path: issue.path.map(String).join('.'), code: issue.code })),
	});
};

const describeWizardContext = (context: WizardDonationContextInput) => ({
	paymentMethod: context.paymentMethod,
	cadence: context.cadence,
	selectedAmount: context.selectedAmount,
	customAmount: context.customAmount,
	selectedTier: context.selectedTier,
	campaignId: context.campaignId,
});
