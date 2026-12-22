import { stringifyCsvLines } from '@/lib/utils/csv';
import { summarizeRecipients } from './payout-step-summary';

describe('summarizeRecipients', () => {
	it('counts CSV rows without the header', () => {
		expect(summarizeRecipients('MSISDN,Amount,Telco')).toBe('0 recipients');
		expect(summarizeRecipients('MSISDN,Amount,Telco\n23231000001,600,Orange')).toBe('1 recipient');
		expect(summarizeRecipients('MSISDN,Amount,Telco\n23231000001,600,Orange\n23231000002,600,Orange')).toBe('2 recipients');
	});

	it('counts a name with a line break as one row', () => {
		const csv = stringifyCsvLines([
			['Mobile Number*', 'First Name'],
			['31000001', 'Amie\n"Ami"\nKamara'],
			['31000002', 'Bintu'],
		]);

		expect(summarizeRecipients(csv)).toBe('2 recipients');
	});

	it('counts previewed payouts', () => {
		expect(summarizeRecipients([{ recipientId: 'recipient-1' }, { recipientId: 'recipient-2' }])).toBe('2 recipients');
	});
});
