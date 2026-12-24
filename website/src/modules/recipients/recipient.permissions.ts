import { ProgramPermission } from '@/generated/prisma/enums';
import type { Session } from '@/modules/auth/auth.types';
import type { ProgramAccess as AccessibleProgram } from '@/modules/program-access/program-access.types';

export const canCreateRecipient = (
	actor: RecipientActor,
	programId: string,
	accessiblePrograms: AccessibleProgram[],
	partnerHasRecipientInProgram = false,
): boolean => {
	if (actor.type === 'contributor') {
		return false;
	}

	if (actor.type === 'local-partner') {
		return partnerHasRecipientInProgram;
	}

	return hasOperatorAccess(accessiblePrograms, programId);
};

export const canReadRecipient = (
	actor: RecipientActor,
	recipient: RecipientOwnership,
	accessiblePrograms: AccessibleProgram[],
): boolean => {
	if (actor.type === 'contributor') {
		return false;
	}

	if (actor.type === 'local-partner') {
		return recipient.localPartnerId === actor.id;
	}

	return recipient.programId !== null && hasOperatorAccess(accessiblePrograms, recipient.programId);
};

export const canUpdateRecipient = (
	actor: RecipientActor,
	recipient: RecipientOwnership,
	requestedProgramId: string | undefined,
	accessiblePrograms: AccessibleProgram[],
): boolean => {
	if (!canReadRecipient(actor, recipient, accessiblePrograms)) {
		return false;
	}

	return (
		actor.type === 'local-partner' ||
		requestedProgramId === undefined ||
		hasOperatorAccess(accessiblePrograms, requestedProgramId)
	);
};

export const canRemoveRecipientFromProgram = (
	actor: RecipientActor,
	programId: string,
	accessiblePrograms: AccessibleProgram[],
): boolean => {
	return actor.type === 'user' && hasOperatorAccess(accessiblePrograms, programId);
};

export const canDeleteRecipient = (
	actor: RecipientActor,
	recipient: RecipientOwnership,
	accessiblePrograms: AccessibleProgram[],
): boolean => actor.type === 'user' && canReadRecipient(actor, recipient, accessiblePrograms);

export const canReviewRecipient = (programId: string | null, accessiblePrograms: AccessibleProgram[]): boolean =>
	programId !== null && hasOperatorAccess(accessiblePrograms, programId);

export const canExportRecipients = (actor: RecipientActor): boolean => actor.type !== 'contributor';

export const hasOperatorAccess = (accessiblePrograms: AccessibleProgram[], programId: string): boolean => {
	return accessiblePrograms.some(
		(program) => program.programId === programId && program.permission === ProgramPermission.operator,
	);
};

type RecipientActor = Pick<Session, 'id' | 'type'>;

type RecipientOwnership = {
	programId: string | null;
	localPartnerId: string;
};
