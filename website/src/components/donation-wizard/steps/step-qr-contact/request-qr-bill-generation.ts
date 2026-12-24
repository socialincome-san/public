import { createWizardQrBillAction } from '@/modules/qr-bills/qr-bill.actions';
import type { DonationAmountContext } from '../../utils/donation-amount';
import type { QrDonorContext } from '../../wizard/donation-wizard-context';
import type { DonationWizardSend } from '../../wizard/types';

type RequestQrBillGenerationInput = {
	context: DonationAmountContext;
	donor: QrDonorContext;
	send: DonationWizardSend;
};

export const requestQrBillGeneration = async ({ context, donor, send }: RequestQrBillGenerationInput) => {
	const requestId = crypto.randomUUID();
	send({
		type: 'QR_CONTACT_SUBMIT',
		requestId,
		donor: {
			firstName: donor.firstName,
			lastName: donor.lastName,
			email: donor.email,
		},
		language: donor.language,
	});

	const result = await createWizardQrBillAction({
		wizardContext: context,
		donor: {
			email: donor.email,
			firstName: donor.firstName,
			lastName: donor.lastName,
			language: donor.language,
		},
		currency: context.currency,
	}).catch(() => null);

	if (!result) {
		send({ type: 'QR_BILL_ERROR', requestId, error: 'failed' });

		return;
	}
	if (!result.success) {
		send({ type: 'QR_BILL_ERROR', requestId, error: result.status === 409 ? 'account-exists' : 'failed' });

		return;
	}

	send({
		type: 'QR_BILL_READY',
		requestId,
		contributorReferenceId: result.data.contributorReferenceId,
		contributionReferenceId: result.data.contributionReferenceId,
		display: result.data.display,
	});
};
