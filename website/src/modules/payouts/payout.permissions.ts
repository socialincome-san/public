import { PayoutStatus, ProgramPermission } from '@/generated/prisma/enums';
import type { ProgramAccesses } from '@/modules/program-access/program-access.types';

export const canReadPayout = (accessiblePrograms: ProgramAccesses, programId: string): boolean =>
	accessiblePrograms.some((program) => program.programId === programId);

export const canWritePayout = (accessiblePrograms: ProgramAccesses, programId: string): boolean =>
	accessiblePrograms.some((program) => program.programId === programId && program.permission === ProgramPermission.operator);

// Mirrors the recipient app: a paid payout is confirmed or contested, a contested one can be resolved.
const recipientPayoutStatusTransitions: Partial<Record<PayoutStatus, PayoutStatus[]>> = {
	[PayoutStatus.paid]: [PayoutStatus.confirmed, PayoutStatus.contested],
	[PayoutStatus.contested]: [PayoutStatus.confirmed],
};

export const canRecipientSetPayoutStatus = (from: PayoutStatus, to: PayoutStatus): boolean =>
	recipientPayoutStatusTransitions[from]?.includes(to) ?? false;
