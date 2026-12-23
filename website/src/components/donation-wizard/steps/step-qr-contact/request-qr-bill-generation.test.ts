const mockCreateWizardQrBillAction = jest.fn();

jest.mock('@/modules/qr-bills/qr-bill.actions', () => ({
	createWizardQrBillAction: mockCreateWizardQrBillAction,
}));

import { getInitialDonationContext } from '../../utils/donation-amount';
import { requestQrBillGeneration } from './request-qr-bill-generation';

const donor = { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', language: 'en' };

const run = async () => {
	const send = jest.fn();
	await requestQrBillGeneration({ context: getInitialDonationContext('CHF'), donor, send });

	return send;
};

describe('requestQrBillGeneration', () => {
	test('asks an existing account to log in', async () => {
		mockCreateWizardQrBillAction.mockResolvedValue({ success: false, error: 'An account already exists', status: 409 });

		expect(await run()).toHaveBeenLastCalledWith({ type: 'QR_BILL_ERROR', requestId: expect.any(String), error: 'account-exists' });
	});

	test('reports other failures as failed', async () => {
		mockCreateWizardQrBillAction.mockResolvedValue({ success: false, error: 'Invalid donation amount' });

		expect(await run()).toHaveBeenLastCalledWith({ type: 'QR_BILL_ERROR', requestId: expect.any(String), error: 'failed' });
	});

	test('leaves the loading state when the action throws', async () => {
		mockCreateWizardQrBillAction.mockRejectedValue(new Error('Failed to fetch'));

		expect(await run()).toHaveBeenLastCalledWith({ type: 'QR_BILL_ERROR', requestId: expect.any(String), error: 'failed' });
	});
});
