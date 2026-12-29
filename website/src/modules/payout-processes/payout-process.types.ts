import type { Currency, PayoutStatus } from '@/generated/prisma/enums';

export type StoppedPayoutRecipient = {
	id: string;
	name: string;
	phoneNumber: string;
};

export type PayoutRecipientCount = {
	ready: number;
	stopped: StoppedPayoutRecipient[];
};

export type PreviewPayout = {
	recipientId: string;
	firstName: string;
	lastName: string;
	phoneNumber: string | null;
	currency: Currency;
	amount: number;
	amountChf: number | null;
	paymentAt: Date;
	status: PayoutStatus;
};
