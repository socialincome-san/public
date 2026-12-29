import { countCsvDataRows } from '@/lib/utils/csv';

export const summarizeRecipients = (data: string | object | null): string | undefined => {
	if (Array.isArray(data)) {
		return formatRecipientCount(data.length);
	}
	if (typeof data === 'string') {
		return formatRecipientCount(countCsvDataRows(data));
	}
};

const formatRecipientCount = (count: number): string => `${count} recipient${count === 1 ? '' : 's'}`;
