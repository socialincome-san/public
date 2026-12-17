import { ContributorReferralSource, PaymentEventType } from '@/generated/prisma/enums';
import {
	listFirebaseStorageFileNames,
	uploadBufferToFirebaseStorage,
} from '@/integrations/firebase/firebase-storage.integration';
import {
	downloadPostFinanceReports,
	listPostFinanceReportFileNames,
} from '@/integrations/postfinance/postfinance-sftp.integration';
import { sendSlackAlert } from '@/lib/utils/slack-alert';
import { getFallbackCampaign } from '@/modules/campaigns/campaign.service';
import {
	getContributionCampaignIdByTransactionId,
	upsertFromBankTransfer,
} from '@/modules/contributions/contribution.service';
import type { PaymentEventRecord } from '@/modules/contributions/contribution.types';
import { findContributorsByPaymentReferenceIds } from '@/modules/contributors/contributor.service';
import { getLatestRates } from '@/modules/exchange-rates/exchange-rate.service';
import { enrollFirstTimeDonor } from '@/modules/mail/mail-sequences.service';
import { getBankStandingOrderCampaignId } from '@/modules/subscriptions/subscription.service';
import { importPaymentFiles, parseCamt054Contributions } from './payment-import.service';

jest.mock('@/integrations/firebase/firebase-storage.integration', () => ({
	downloadFirebaseStorageFile: jest.fn(),
	listFirebaseStorageFileNames: jest.fn(),
	listFirebaseStorageFiles: jest.fn(),
	uploadBufferToFirebaseStorage: jest.fn(),
}));
jest.mock('@/integrations/postfinance/postfinance-sftp.integration', () => ({
	downloadPostFinanceReports: jest.fn(),
	listPostFinanceReportFileNames: jest.fn(),
}));
jest.mock('@/lib/utils/slack-alert', () => ({
	sendSlackAlert: jest.fn(),
}));
jest.mock('@/modules/campaigns/campaign.service', () => ({
	getFallbackCampaign: jest.fn(),
}));
jest.mock('@/modules/contributions/contribution.service', () => ({
	getContributionCampaignIdByTransactionId: jest.fn(),
	upsertFromBankTransfer: jest.fn(),
}));
jest.mock('@/modules/subscriptions/subscription.service', () => ({
	getBankStandingOrderCampaignId: jest.fn(),
}));
jest.mock('@/modules/contributors/contributor.service', () => ({
	findContributorsByPaymentReferenceIds: jest.fn(),
}));
jest.mock('@/modules/exchange-rates/exchange-rate.service', () => ({
	getLatestRates: jest.fn(),
}));
jest.mock('@/modules/mail/mail-sequences.service', () => ({
	enrollFirstTimeDonor: jest.fn(),
}));
jest.mock('@/modules/qr-bills/qr-bill-reference.service', () => ({
	parseQrBillReference: (referenceId: string) => ({
		success: true,
		data: referenceId.startsWith('0000000')
			? {
					contributorReferenceId: referenceId.slice(7, 20),
					contributionReferenceId: undefined,
				}
			: {
					contributorReferenceId: referenceId.slice(3, 16),
					contributionReferenceId: referenceId.slice(16, 26),
				},
	}),
}));

const camt054TwoEntries = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08">
	<BkToCstmrDbtCdtNtfctn>
		<Ntfctn>
			<Ntry>
				<Amt Ccy="CHF">30.00</Amt>
				<NtryDtls>
					<TxDtls>
						<RmtInf><Strd><CdtrRefInf><Ref>000000017368904740340000019</Ref></CdtrRefInf></Strd></RmtInf>
					</TxDtls>
				</NtryDtls>
			</Ntry>
			<Ntry>
				<Amt Ccy="CHF">2.00</Amt>
				<NtryDtls>
					<TxDtls>
						<RmtInf><Strd><CdtrRefInf><Ref>000176590200045017659021118</Ref></CdtrRefInf></Strd></RmtInf>
					</TxDtls>
				</NtryDtls>
			</Ntry>
		</Ntfctn>
	</BkToCstmrDbtCdtNtfctn>
</Document>`;

const camt054EurEntry = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.054.001.08">
	<BkToCstmrDbtCdtNtfctn>
		<Ntfctn>
			<Ntry>
				<Amt Ccy="EUR">100.00</Amt>
				<NtryDtls>
					<TxDtls>
						<RmtInf><Strd><CdtrRefInf><Ref>000176590200045017659021118</Ref></CdtrRefInf></Strd></RmtInf>
					</TxDtls>
				</NtryDtls>
			</Ntry>
		</Ntfctn>
	</BkToCstmrDbtCdtNtfctn>
</Document>`;

const contributor = {
	id: 'contributor-id',
	legacyFirestoreId: null,
	accountId: 'account-id',
	contactId: 'contact-id',
	referral: ContributorReferralSource.other,
	needsOnboarding: false,
	paymentReferenceId: '1765902000450',
	stripeCustomerId: null,
	createdAt: new Date('2026-01-01T00:00:00Z'),
	updatedAt: null,
	contact: {
		id: 'contact-id',
		firstName: 'Test',
		lastName: 'Contributor',
		callingName: null,
		email: null,
		gender: null,
		language: null,
		dateOfBirth: null,
		profession: null,
		phoneId: null,
		addressId: null,
		isInstitution: false,
		createdAt: new Date('2026-01-01T00:00:00Z'),
		updatedAt: null,
		address: null,
	},
};

describe('parseCamt054Contributions', () => {
	test('extracts two contributions with the correct reference and amount per entry', () => {
		const result = parseCamt054Contributions(camt054TwoEntries);

		expect(result.success).toBe(true);
		if (!result.success) {
			throw new Error(result.error);
		}

		expect(result.data).toHaveLength(2);
		expect(result.data[0]).toMatchObject({
			referenceId: '000000017368904740340000019',
			amount: 30,
			currency: 'CHF',
		});
		expect(result.data[1]).toMatchObject({
			referenceId: '000176590200045017659021118',
			amount: 2,
			currency: 'CHF',
		});
	});

	test('skips Stripe payouts by debtor IBAN or name without alerting about the missing reference', () => {
		const stripePayoutByName = `<Ntry>
			<Amt Ccy="CHF">100.00</Amt>
			<NtryDtls>
				<TxDtls>
					<RltdPties>
						<Dbtr><Pty><Nm>Stripe Payments UK Ltd</Nm></Pty></Dbtr>
					</RltdPties>
					<RmtInf><Ustrd>NOTPROVIDED</Ustrd></RmtInf>
				</TxDtls>
			</NtryDtls>
		</Ntry>`;
		const stripePayoutByIban = `<Ntry>
			<Amt Ccy="CHF">100.00</Amt>
			<NtryDtls>
				<TxDtls>
					<RltdPties><DbtrAcct><Id><IBAN>LU72 4080 0000 0001 0375</IBAN></Id></DbtrAcct></RltdPties>
					<RmtInf><Ustrd>NOTPROVIDED</Ustrd></RmtInf>
				</TxDtls>
			</NtryDtls>
		</Ntry>`;
		const result = parseCamt054Contributions(
			camt054TwoEntries.replace('</Ntfctn>', `${stripePayoutByName}${stripePayoutByIban}</Ntfctn>`),
		);

		expect(result.success).toBe(true);
		if (!result.success) {
			throw new Error(result.error);
		}

		expect(result.data).toHaveLength(2);
		expect(sendSlackAlert).not.toHaveBeenCalled();
	});

	test('alerts for non-Stripe entries without a reference', () => {
		const missingReferenceEntry = `<Ntry>
			<Amt Ccy="CHF">100.00</Amt>
			<NtryDtls><TxDtls><RmtInf><Ustrd>NOTPROVIDED</Ustrd></RmtInf></TxDtls></NtryDtls>
		</Ntry>`;

		parseCamt054Contributions(camt054TwoEntries.replace('</Ntfctn>', `${missingReferenceEntry}</Ntfctn>`));

		expect(sendSlackAlert).toHaveBeenCalledWith(
			'Skipped processing a payment entry without reference ID',
			expect.anything(),
		);
		expect(typeof jest.mocked(sendSlackAlert).mock.calls[0]?.[1]?.rawContent).toBe('string');
	});
});

describe('importPaymentFiles', () => {
	beforeEach(() => {
		jest.resetAllMocks();
		jest.mocked(getContributionCampaignIdByTransactionId).mockResolvedValue({ success: true, data: undefined });
		jest.mocked(getBankStandingOrderCampaignId).mockResolvedValue({ success: true, data: undefined });
		jest.mocked(enrollFirstTimeDonor).mockResolvedValue({ success: true, data: { scheduled: 4 } });
	});

	test('skips stored reports, imports matching contributions, and archives every new report', async () => {
		const existingReportName = 'camt.054_P_existing.xml';
		const paymentReportName = 'camt.054_P_new.xml';
		const balanceReportName = 'camt.052_new.xml';
		const referenceId = '000176590200045017659021118';
		const contributorReferenceId = referenceId.slice(3, 16);
		const contributionReferenceId = referenceId.slice(16, 26);
		const paymentContents = Buffer.from(camt054TwoEntries.replace('000000017368904740340000019', referenceId));
		const balanceContents = Buffer.from('<Document />');
		const paymentEvent: PaymentEventRecord = {
			id: 'payment-event-id',
			type: PaymentEventType.bank_transfer,
			transactionId: contributionReferenceId,
			contributionId: 'contribution-id',
			createdAt: new Date('2026-01-16T00:00:00Z'),
			updatedAt: null,
		};
		jest.mocked(listFirebaseStorageFileNames).mockResolvedValue({
			success: true,
			data: [existingReportName],
		});
		jest.mocked(listPostFinanceReportFileNames).mockResolvedValue({
			success: true,
			data: [existingReportName, paymentReportName, balanceReportName],
		});
		jest.mocked(downloadPostFinanceReports).mockResolvedValue({
			success: true,
			data: [
				{ name: paymentReportName, contents: paymentContents },
				{ name: balanceReportName, contents: balanceContents },
			],
		});
		jest.mocked(uploadBufferToFirebaseStorage).mockResolvedValue({ success: true, data: undefined });
		jest.mocked(getFallbackCampaign).mockResolvedValue({
			success: true,
			data: {
				id: 'fallback-campaign-id',
				slug: null,
				endDate: new Date('2026-12-31T00:00:00Z'),
				programId: 'program-id',
			},
		});
		jest.mocked(findContributorsByPaymentReferenceIds).mockResolvedValue({
			success: true,
			data: [{ ...contributor, paymentReferenceId: contributorReferenceId }],
		});
		jest.mocked(upsertFromBankTransfer).mockResolvedValue({ success: true, data: paymentEvent });

		await expect(importPaymentFiles('test-bucket')).resolves.toEqual({
			success: true,
			data: [paymentEvent, paymentEvent],
		});
		expect(downloadPostFinanceReports).toHaveBeenCalledWith([paymentReportName, balanceReportName]);
		expect(findContributorsByPaymentReferenceIds).toHaveBeenCalledWith([contributorReferenceId, contributorReferenceId]);
		expect(upsertFromBankTransfer).toHaveBeenCalledTimes(2);
		expect(jest.mocked(upsertFromBankTransfer).mock.calls[0]?.[1]).toMatchObject({
			transactionId: contributionReferenceId,
			contribution: {
				campaignId: 'fallback-campaign-id',
				contributorId: 'contributor-id',
				amountChf: 30,
				currency: 'CHF',
			},
		});
		expect(jest.mocked(upsertFromBankTransfer).mock.calls[1]?.[1]).toMatchObject({
			contribution: {
				amountChf: 2,
				currency: 'CHF',
			},
		});
		expect(uploadBufferToFirebaseStorage).toHaveBeenNthCalledWith(1, 'test-bucket', paymentContents, paymentReportName);
		expect(uploadBufferToFirebaseStorage).toHaveBeenNthCalledWith(2, 'test-bucket', balanceContents, balanceReportName);
		expect(enrollFirstTimeDonor).toHaveBeenCalledWith(
			expect.objectContaining({ id: 'contributor-id', contactId: 'contact-id' }),
			{ id: paymentEvent.contributionId, createdAt: paymentEvent.createdAt },
		);
	});

	test('still imports and archives when the donor welcome series cannot be planned', async () => {
		const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
		const paymentReportName = 'camt.054_P_welcome.xml';
		const referenceId = '000176590200045017659021118';
		const paymentContents = Buffer.from(camt054TwoEntries.replace('000000017368904740340000019', referenceId));
		const paymentEvent: PaymentEventRecord = {
			id: 'payment-event-id',
			type: PaymentEventType.bank_transfer,
			transactionId: referenceId.slice(16, 26),
			contributionId: 'contribution-id',
			createdAt: new Date('2026-01-16T00:00:00Z'),
			updatedAt: null,
		};
		jest.mocked(listFirebaseStorageFileNames).mockResolvedValue({ success: true, data: [] });
		jest.mocked(listPostFinanceReportFileNames).mockResolvedValue({ success: true, data: [paymentReportName] });
		jest.mocked(downloadPostFinanceReports).mockResolvedValue({
			success: true,
			data: [{ name: paymentReportName, contents: paymentContents }],
		});
		jest.mocked(uploadBufferToFirebaseStorage).mockResolvedValue({ success: true, data: undefined });
		jest.mocked(getFallbackCampaign).mockResolvedValue({
			success: true,
			data: {
				id: 'fallback-campaign-id',
				slug: null,
				endDate: new Date('2026-12-31T00:00:00Z'),
				programId: 'program-id',
			},
		});
		jest.mocked(findContributorsByPaymentReferenceIds).mockResolvedValue({
			success: true,
			data: [{ ...contributor, paymentReferenceId: referenceId.slice(3, 16) }],
		});
		jest.mocked(upsertFromBankTransfer).mockResolvedValue({ success: true, data: paymentEvent });
		jest.mocked(enrollFirstTimeDonor).mockResolvedValue({ success: false, error: 'Could not enroll in sequence' });

		await expect(importPaymentFiles('test-bucket')).resolves.toEqual({
			success: true,
			data: [paymentEvent, paymentEvent],
		});
		expect(uploadBufferToFirebaseStorage).toHaveBeenCalledWith('test-bucket', paymentContents, paymentReportName);
		expect(consoleError).toHaveBeenCalledWith('Could not plan the donor welcome series', {
			contributionId: 'contribution-id',
			error: 'Could not enroll in sequence',
		});
		consoleError.mockRestore();
	});

	test('does not archive a CAMT file when persist fails so the next import can retry it', async () => {
		const paymentReportName = 'camt.054_P_retry.xml';
		const referenceId = '000176590200045017659021118';
		const paymentContents = Buffer.from(camt054TwoEntries.replace('000000017368904740340000019', referenceId));

		jest.mocked(listFirebaseStorageFileNames).mockResolvedValue({ success: true, data: [] });
		jest.mocked(listPostFinanceReportFileNames).mockResolvedValue({
			success: true,
			data: [paymentReportName],
		});
		jest.mocked(downloadPostFinanceReports).mockResolvedValue({
			success: true,
			data: [{ name: paymentReportName, contents: paymentContents }],
		});
		jest.mocked(getFallbackCampaign).mockResolvedValue({
			success: true,
			data: {
				id: 'fallback-campaign-id',
				slug: null,
				endDate: new Date('2026-12-31T00:00:00Z'),
				programId: 'program-id',
			},
		});
		jest.mocked(findContributorsByPaymentReferenceIds).mockResolvedValue({
			success: true,
			data: [{ ...contributor, paymentReferenceId: referenceId.slice(3, 16) }],
		});
		jest.mocked(upsertFromBankTransfer).mockResolvedValue({
			success: false,
			error: 'Could not upsert contribution',
		});

		await expect(importPaymentFiles('test-bucket')).resolves.toEqual({
			success: false,
			error: 'Failed to create payment events with contributions',
		});
		expect(uploadBufferToFirebaseStorage).not.toHaveBeenCalled();
	});

	test('converts EUR amounts to CHF and fails the contribution when rates are missing', async () => {
		const paymentReportName = 'camt.054_P_eur.xml';
		const referenceId = '000176590200045017659021118';
		const contributionReferenceId = referenceId.slice(16, 26);
		const paymentContents = Buffer.from(camt054EurEntry);
		const paymentEvent: PaymentEventRecord = {
			id: 'payment-event-id',
			type: PaymentEventType.bank_transfer,
			transactionId: contributionReferenceId,
			contributionId: 'contribution-id',
			createdAt: new Date('2026-01-16T00:00:00Z'),
			updatedAt: null,
		};

		jest.mocked(listFirebaseStorageFileNames).mockResolvedValue({ success: true, data: [] });
		jest.mocked(listPostFinanceReportFileNames).mockResolvedValue({
			success: true,
			data: [paymentReportName],
		});
		jest.mocked(downloadPostFinanceReports).mockResolvedValue({
			success: true,
			data: [{ name: paymentReportName, contents: paymentContents }],
		});
		jest.mocked(uploadBufferToFirebaseStorage).mockResolvedValue({ success: true, data: undefined });
		jest.mocked(getFallbackCampaign).mockResolvedValue({
			success: true,
			data: {
				id: 'fallback-campaign-id',
				slug: null,
				endDate: new Date('2026-12-31T00:00:00Z'),
				programId: 'program-id',
			},
		});
		jest.mocked(findContributorsByPaymentReferenceIds).mockResolvedValue({
			success: true,
			data: [{ ...contributor, paymentReferenceId: referenceId.slice(3, 16) }],
		});
		jest.mocked(getLatestRates).mockResolvedValue({
			success: true,
			data: { CHF: 1, EUR: 0.95 },
		});
		jest.mocked(upsertFromBankTransfer).mockResolvedValue({ success: true, data: paymentEvent });

		await expect(importPaymentFiles('test-bucket')).resolves.toEqual({
			success: true,
			data: [paymentEvent],
		});
		expect(jest.mocked(upsertFromBankTransfer).mock.calls[0]?.[0]).toEqual({
			actor: { type: 'system', id: 'payment-files-import' },
			source: 'system',
		});
		expect(jest.mocked(upsertFromBankTransfer).mock.calls[0]?.[1]).toMatchObject({
			contribution: {
				amount: 100,
				currency: 'EUR',
				amountChf: Math.round((100 / 0.95) * 100) / 100,
			},
		});
		expect(jest.mocked(upsertFromBankTransfer).mock.calls[0]?.[1].contribution.amountChf).not.toBe(100);

		jest.mocked(getLatestRates).mockResolvedValue({
			success: false,
			error: 'Exchange rates are unavailable',
		});
		jest.mocked(upsertFromBankTransfer).mockClear();
		jest.mocked(uploadBufferToFirebaseStorage).mockClear();

		await expect(importPaymentFiles('test-bucket')).resolves.toEqual({
			success: false,
			error: 'Exchange rates are unavailable',
		});
		expect(upsertFromBankTransfer).not.toHaveBeenCalled();
		expect(uploadBufferToFirebaseStorage).not.toHaveBeenCalled();
	});

	describe('campaign of an imported QR payment', () => {
		const referenceId = '000176590200045017659021118';
		const contributorReferenceId = referenceId.slice(3, 16);
		const contributionReferenceId = referenceId.slice(16, 26);
		const paymentEvent: PaymentEventRecord = {
			id: 'payment-event-id',
			type: PaymentEventType.bank_transfer,
			transactionId: contributionReferenceId,
			contributionId: 'contribution-id',
			createdAt: new Date('2026-01-16T00:00:00Z'),
			updatedAt: null,
		};

		beforeEach(() => {
			jest.mocked(listFirebaseStorageFileNames).mockResolvedValue({ success: true, data: [] });
			jest.mocked(listPostFinanceReportFileNames).mockResolvedValue({ success: true, data: ['camt.054_P_qr.xml'] });
			jest.mocked(downloadPostFinanceReports).mockResolvedValue({
				success: true,
				data: [{ name: 'camt.054_P_qr.xml', contents: Buffer.from(camt054EurEntry.replace('EUR', 'CHF')) }],
			});
			jest.mocked(uploadBufferToFirebaseStorage).mockResolvedValue({ success: true, data: undefined });
			jest.mocked(getFallbackCampaign).mockResolvedValue({
				success: true,
				data: {
					id: 'fallback-campaign-id',
					slug: null,
					endDate: new Date('2026-12-31T00:00:00Z'),
					programId: 'program-id',
				},
			});
			jest.mocked(findContributorsByPaymentReferenceIds).mockResolvedValue({
				success: true,
				data: [{ ...contributor, paymentReferenceId: contributorReferenceId }],
			});
			jest.mocked(upsertFromBankTransfer).mockResolvedValue({ success: true, data: paymentEvent });
		});

		const importedCampaignId = async () => {
			await expect(importPaymentFiles('test-bucket')).resolves.toEqual({ success: true, data: [paymentEvent] });

			return jest.mocked(upsertFromBankTransfer).mock.calls[0]?.[1].contribution.campaignId;
		};

		test('keeps the campaign of the contribution booked under the reference, pending or reused', async () => {
			jest.mocked(getContributionCampaignIdByTransactionId).mockResolvedValue({ success: true, data: 'wizard-campaign-id' });
			jest.mocked(getBankStandingOrderCampaignId).mockResolvedValue({ success: true, data: 'subscription-campaign-id' });

			await expect(importedCampaignId()).resolves.toBe('wizard-campaign-id');
			expect(getContributionCampaignIdByTransactionId).toHaveBeenCalledWith(contributionReferenceId, 'contributor-id');
			expect(getBankStandingOrderCampaignId).not.toHaveBeenCalled();
		});

		test('uses the campaign of the standing order for later monthly payments', async () => {
			jest.mocked(getBankStandingOrderCampaignId).mockResolvedValue({ success: true, data: 'subscription-campaign-id' });

			await expect(importedCampaignId()).resolves.toBe('subscription-campaign-id');
			expect(getBankStandingOrderCampaignId).toHaveBeenCalledWith(contributionReferenceId, 'contributor-id');
		});

		test('falls back to the fallback campaign without a pending contribution or standing order', async () => {
			await expect(importedCampaignId()).resolves.toBe('fallback-campaign-id');
		});

		test('books and archives with the fallback campaign when the campaign lookup fails', async () => {
			jest.spyOn(console, 'error').mockImplementation(() => undefined);
			jest.mocked(getContributionCampaignIdByTransactionId).mockResolvedValue({
				success: false,
				error: 'Could not load contribution',
			});

			await expect(importedCampaignId()).resolves.toBe('fallback-campaign-id');
			expect(uploadBufferToFirebaseStorage).toHaveBeenCalled();
		});
	});
});
