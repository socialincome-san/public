import { ProgramPermission, UserRole } from '@/generated/prisma/enums';
import { getSessionAuditContext } from '@/lib/audit/audit-context';
import type { AuditContext } from '@/lib/audit/audit-types';
import { resultFail, resultOk, type Result } from '@/lib/result';
import {
	createFirebaseUserByEmail,
	deleteFirebaseUserByUidIfExists,
	findFirebaseUserByEmail,
	updateFirebaseUserByUid,
} from '@/modules/auth/auth.service';
import { isSurveyLoginEmail } from '@/modules/surveys/survey-login.service';
import { isAdminRole } from './user.permissions';
import * as userRepository from './user.repository.read';
import * as userWriteRepository from './user.repository.write';
import type { CreateUserInput, UpdateUserInput, UpdateUserSelfInput } from './user.schemas';
import type {
	UserPaginatedTableView,
	UserPayload,
	UserSession,
	UserStripeCheckoutContext,
	UserTableQuery,
	UserTableViewRow,
} from './user.types';

export const getUser = async (actorUserId: string, userId: string): Promise<Result<UserPayload>> => {
	try {
		const isAdminResult = await isAdmin(actorUserId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const user = await userRepository.findUserById(userId);
		if (!user) {
			return resultFail('User not found');
		}

		return resultOk({
			id: user.id,
			firstName: user.contact.firstName,
			lastName: user.contact.lastName,
			email: user.contact.email,
			role: user.role,
			organizationId: user.activeOrganization?.id ?? null,
			organizationIds: user.organizationAccesses.map((access) => access.organizationId),
		});
	} catch (error) {
		console.error('Could not fetch user', { actorUserId, userId, error });

		return resultFail('Could not fetch user');
	}
};

export const getUserOptions = async (actorUserId: string): Promise<Result<{ id: string; name: string }[]>> => {
	try {
		const isAdminResult = await isAdmin(actorUserId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		return resultOk(await userRepository.findOrganizationOptions());
	} catch (error) {
		console.error('Could not load user options', { actorUserId, error });

		return resultFail('Could not load user options');
	}
};

export const getPaginatedUserTableView = async (
	actorUserId: string,
	query: UserTableQuery,
): Promise<Result<UserPaginatedTableView>> => {
	try {
		const isAdminResult = await isAdmin(actorUserId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const { users, totalCount } = await userRepository.findPaginatedUsers(query);
		const tableRows: UserTableViewRow[] = users.map((user) => ({
			id: user.id,
			firstName: user.contact?.firstName ?? null,
			lastName: user.contact?.lastName ?? null,
			email: user.contact?.email ?? null,
			firebaseAuthUserId: user.account.firebaseAuthUserId,
			role: user.role,
			organizationName: user.activeOrganization?.name ?? null,
			organizationNames: user.organizationAccesses
				.map((access) => access.organization.name)
				.sort((a, b) => a.localeCompare(b))
				.join(', '),
			createdAt: user.createdAt,
		}));

		return resultOk({ tableRows, totalCount });
	} catch (error) {
		console.error('Could not fetch users', { actorUserId, error });

		return resultFail('Could not fetch users');
	}
};

export const getCurrentUserSession = async (firebaseAuthUserId: string): Promise<Result<UserSession>> => {
	try {
		const user = await userRepository.findUserSessionByFirebaseAuthUserId(firebaseAuthUserId);
		if (!user) {
			return resultFail('User not found');
		}

		const contact = user.contact;
		const programs = user.activeOrganization
			? Array.from(
					new Map(
						user.activeOrganization.programAccesses.map((access) => [
							access.program.id,
							{ id: access.program.id, name: access.program.name },
						]),
					).values(),
				)
			: [];

		return resultOk({
			type: 'user',
			id: user.id,
			role: user.role,
			firstName: contact?.firstName ?? null,
			lastName: contact?.lastName ?? null,
			email: contact?.email ?? null,
			gender: contact?.gender ?? null,
			language: contact?.language ?? null,
			street: contact?.address?.street ?? null,
			number: contact?.address?.number ?? null,
			city: contact?.address?.city ?? null,
			zip: contact?.address?.zip ?? null,
			country: contact?.address?.country ?? null,
			activeOrganization: user.activeOrganization
				? {
						id: user.activeOrganization.id,
						name: user.activeOrganization.name,
					}
				: null,
			organizations: user.organizationAccesses.map((access) => ({
				id: access.organization.id,
				name: access.organization.name,
			})),
			programs,
			hasAnyOperatorProgramAccess: Boolean(
				user.activeOrganization?.programAccesses.some((access) => access.permission === ProgramPermission.operator),
			),
			tablePageSize: user.tablePageSize,
		});
	} catch (error) {
		console.error('Could not fetch user session', { firebaseAuthUserId, error });

		return resultFail('Error fetching user information');
	}
};

export const getUserStripeCheckoutContext = async (userId: string): Promise<Result<UserStripeCheckoutContext>> => {
	try {
		const user = await userRepository.findUserStripeCheckoutContext(userId);
		if (!user) {
			return resultFail('User account not found');
		}

		return resultOk({
			accountId: user.accountId,
			contactId: user.contactId,
			email: user.contact?.email ?? null,
			firstName: user.contact?.firstName ?? null,
			lastName: user.contact?.lastName ?? null,
		});
	} catch (error) {
		console.error('Could not fetch user for Stripe checkout', { userId, error });

		return resultFail('Could not fetch user');
	}
};

export const getUserContactIdByAccountId = async (accountId: string): Promise<Result<string | null>> => {
	try {
		const user = await userRepository.findUserContactIdByAccountId(accountId);

		return resultOk(user?.contactId ?? null);
	} catch (error) {
		console.error('Could not fetch user contact by account', { accountId, error });

		return resultFail('Could not fetch user');
	}
};

export const isAdmin = async (userId: string): Promise<Result<true>> => {
	const roleResult = await getUserRole(userId);
	if (!roleResult.success) {
		return roleResult;
	}

	return isAdminRole(roleResult.data) ? resultOk(true) : resultFail('Permission denied');
};

export const getUserRole = async (userId: string): Promise<Result<UserRole>> => {
	try {
		const user = await userRepository.findUserRole(userId);
		if (!user) {
			return resultFail('User not found');
		}

		return resultOk(user.role);
	} catch (error) {
		console.error('Could not get user role', { userId, error });

		return resultFail('Could not get user role');
	}
};

export const getActiveOrganizationId = async (userId: string): Promise<Result<string>> => {
	try {
		const user = await userRepository.findActiveOrganizationIdByUserId(userId);

		return user?.activeOrganizationId ? resultOk(user.activeOrganizationId) : resultFail('User has no active organization');
	} catch (error) {
		console.error('Could not get active organization', { userId, error });

		return resultFail('Could not get active organization');
	}
};

export const isUserEmailAvailable = async (email: string): Promise<Result<boolean>> => {
	try {
		return resultOk(!(await userRepository.findContactByEmail(email.trim().toLowerCase())));
	} catch (error) {
		console.error('Could not check user email availability', { error });

		return resultFail('Could not check user email availability');
	}
};

export const createUser = async (session: UserSession, input: CreateUserInput): Promise<Result<UserPayload>> => {
	try {
		const isAdminResult = await isAdmin(session.id);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const uniquenessResult = await validateEmailUniqueness(input.email);
		if (!uniquenessResult.success) {
			return uniquenessResult;
		}

		const activeOrganizationId = getPreferredActiveOrganizationId(input.organizationIds);
		if (!activeOrganizationId) {
			return resultFail('At least one organization permission is required.');
		}

		const existingFirebaseUserResult = await findFirebaseUserByEmail(input.email);
		if (!existingFirebaseUserResult.success) {
			console.error('Could not check Firebase user for user creation', { error: existingFirebaseUserResult.error });

			return resultFail('Could not check existing authentication user');
		}
		// Whoever created a survey knows its login password, so that login must not gain more access.
		const surveyLoginResult = await isSurveyLoginEmail(input.email);
		if (!surveyLoginResult.success) {
			return resultFail(surveyLoginResult.error);
		}
		if (surveyLoginResult.data) {
			return resultFail('This email is used for a survey login.');
		}

		const displayName = `${input.firstName} ${input.lastName}`.trim();
		const firebaseUserResult = existingFirebaseUserResult.data
			? resultOk(existingFirebaseUserResult.data)
			: await createFirebaseUserByEmail({ email: input.email, displayName });
		if (!firebaseUserResult.success) {
			console.error('Could not create Firebase user for user creation', { error: firebaseUserResult.error });

			return resultFail('Could not create authentication user');
		}

		const firebaseUser = firebaseUserResult.data;
		const didCreateFirebaseUser = !existingFirebaseUserResult.data;
		let createdUser: Awaited<ReturnType<typeof userWriteRepository.createUser>>;
		try {
			createdUser = await userWriteRepository.createUser(
				getSessionAuditContext(session),
				input,
				firebaseUser.uid,
				activeOrganizationId,
			);
		} catch (error) {
			if (didCreateFirebaseUser) {
				const rollbackResult = await deleteFirebaseUserByUidIfExists(firebaseUser.uid);
				if (!rollbackResult.success) {
					console.warn('Could not rollback Firebase user after failed user creation', {
						firebaseUid: firebaseUser.uid,
						error: rollbackResult.error,
					});
				}
			}

			console.error('Could not persist user', { actorUserId: session.id, error });

			return resultFail('Could not create user. Please try again later.');
		}

		const firebaseSyncResult = await updateFirebaseUserByUid(firebaseUser.uid, {
			email: input.email,
			displayName,
			emailVerified: true,
		});
		if (!firebaseSyncResult.success) {
			console.warn('Could not fully sync Firebase Auth user on user creation', {
				firebaseUid: firebaseUser.uid,
				error: firebaseSyncResult.error,
			});
		}

		return resultOk(toUserPayload(createdUser, input.organizationIds));
	} catch (error) {
		console.error('Could not create user', { actorUserId: session.id, error });

		return resultFail('Could not create user. Please try again later.');
	}
};

export const createPublicOnboardingUser = async (input: {
	email: string;
	firstName: string;
	lastName: string;
	organizationId: string;
}): Promise<Result<{ userId: string }>> => {
	try {
		const uniquenessResult = await validateEmailUniqueness(input.email);
		if (!uniquenessResult.success) {
			return uniquenessResult;
		}

		const existingFirebaseUserResult = await findFirebaseUserByEmail(input.email);
		if (!existingFirebaseUserResult.success) {
			console.error('Could not check Firebase user for public onboarding', { error: existingFirebaseUserResult.error });

			return resultFail('Could not check existing authentication user');
		}
		// Whoever created a survey knows its login password, so that login must not gain more access.
		const surveyLoginResult = await isSurveyLoginEmail(input.email);
		if (!surveyLoginResult.success) {
			return resultFail(surveyLoginResult.error);
		}
		if (surveyLoginResult.data) {
			return resultFail('This email is used for a survey login.');
		}
		const displayName = `${input.firstName} ${input.lastName}`.trim();
		const firebaseUserResult = existingFirebaseUserResult.data
			? resultOk(existingFirebaseUserResult.data)
			: await createFirebaseUserByEmail({ email: input.email, displayName });
		if (!firebaseUserResult.success) {
			console.error('Could not create Firebase user for public onboarding', { error: firebaseUserResult.error });

			return resultFail('Could not create authentication user');
		}

		const didCreateFirebaseUser = !existingFirebaseUserResult.data;
		try {
			const user = await userWriteRepository.createUser(
				{ actor: { type: 'system', id: 'public-onboarding' }, source: 'system' },
				{
					email: input.email,
					firstName: input.firstName,
					lastName: input.lastName,
					role: UserRole.user,
					organizationIds: [input.organizationId],
				},
				firebaseUserResult.data.uid,
				input.organizationId,
			);

			return resultOk({ userId: user.id });
		} catch (error) {
			if (didCreateFirebaseUser) {
				const rollbackResult = await deleteFirebaseUserByUidIfExists(firebaseUserResult.data.uid);
				if (!rollbackResult.success) {
					console.warn('Could not rollback Firebase user after failed onboarding user creation', {
						firebaseUid: firebaseUserResult.data.uid,
						error: rollbackResult.error,
					});
				}
			}
			console.error('Could not persist public onboarding user', { error });

			return resultFail('Could not create user. Please try again later.');
		}
	} catch (error) {
		console.error('Could not create public onboarding user', { error });

		return resultFail('Could not create user. Please try again later.');
	}
};

export const updateUser = async (session: UserSession, input: UpdateUserInput): Promise<Result<UserPayload>> => {
	try {
		const isAdminResult = await isAdmin(session.id);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const existingUser = await userRepository.findUserForUpdate(input.id);
		if (!existingUser) {
			return resultFail('User not found');
		}

		const uniquenessResult = await validateEmailUniqueness(input.email, existingUser.contact.id);
		if (!uniquenessResult.success) {
			return uniquenessResult;
		}

		const activeOrganizationId = getPreferredActiveOrganizationId(input.organizationIds, existingUser.activeOrganizationId);
		const updatedUser = await userWriteRepository.updateUser(getSessionAuditContext(session), input, activeOrganizationId);
		const newDisplayName = `${input.firstName} ${input.lastName}`.trim();
		const oldDisplayName = `${existingUser.contact.firstName} ${existingUser.contact.lastName}`.trim();
		const shouldSyncFirebaseUser = input.email !== existingUser.contact.email || newDisplayName !== oldDisplayName;

		if (shouldSyncFirebaseUser) {
			const firebaseUpdateResult = await updateFirebaseUserByUid(existingUser.account.firebaseAuthUserId, {
				email: input.email,
				displayName: newDisplayName,
				emailVerified: true,
			});
			if (!firebaseUpdateResult.success) {
				console.warn('Could not fully sync Firebase Auth user on user update', {
					firebaseUid: existingUser.account.firebaseAuthUserId,
					error: firebaseUpdateResult.error,
				});
			}
		}

		return resultOk(toUserPayload(updatedUser, input.organizationIds));
	} catch (error) {
		console.error('Could not update user', { actorUserId: session.id, userId: input.id, error });

		return resultFail('Could not update user. Please try again later.');
	}
};

export const updateUserSelf = async (session: UserSession, input: UpdateUserSelfInput): Promise<Result<UserPayload>> => {
	const userId = session.id;
	try {
		const existingUser = await userRepository.findUserForSelfUpdate(userId);
		if (!existingUser) {
			return resultFail('User not found');
		}

		if (input.email && input.email !== existingUser.contact.email) {
			return resultFail('You cannot change your email yourself.');
		}

		const allowedOrganizationIds = existingUser.organizationAccesses.map((access) => access.organizationId);
		const activeOrganizationId =
			input.organizationId && allowedOrganizationIds.includes(input.organizationId) ? input.organizationId : undefined;
		const updatedUser = await userWriteRepository.updateUserSelf(
			getSessionAuditContext(session),
			userId,
			input,
			activeOrganizationId,
		);

		return resultOk(
			toUserPayload(
				updatedUser,
				updatedUser.organizationAccesses.map((access) => access.organizationId),
			),
		);
	} catch (error) {
		console.error('Could not update user', { userId, error });

		return resultFail('Could not update user');
	}
};

/** Replaces the members of an organization, as set in the organization form. The caller authorizes. */
export const updateOrganizationMembers = async (
	audit: AuditContext,
	input: { organizationId: string; memberIds: string[] },
): Promise<Result<void>> => {
	try {
		await userWriteRepository.updateOrganizationMembers(audit, input);

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not update organization members', { organizationId: input.organizationId, error });

		return resultFail('Could not update organization members');
	}
};

export const deleteUser = async (session: UserSession, targetUserId: string): Promise<Result<void>> => {
	try {
		const isAdminResult = await isAdmin(session.id);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		if (session.id === targetUserId) {
			return resultFail('You cannot delete your own user account.');
		}

		const existingUser = await userRepository.findUserForDeletion(targetUserId);
		if (!existingUser) {
			return resultFail('User not found');
		}

		await userWriteRepository.deleteUser(getSessionAuditContext(session), targetUserId);

		const firebaseDeleteResult = await deleteFirebaseUserByUidIfExists(existingUser.account.firebaseAuthUserId);
		if (!firebaseDeleteResult.success) {
			console.warn('User deleted in DB but Firebase user deletion failed', {
				userId: targetUserId,
				firebaseUid: existingUser.account.firebaseAuthUserId,
				error: firebaseDeleteResult.error,
			});
		}

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not delete user', { actorUserId: session.id, targetUserId, error });

		return resultFail('Could not delete user. Please try again later.');
	}
};

const validateEmailUniqueness = async (email: string, existingContactId?: string): Promise<Result<void>> => {
	const emailConflict = await userRepository.findContactByEmail(email);
	if (emailConflict && emailConflict.id !== existingContactId) {
		return resultFail('A user with this email already exists.');
	}

	return resultOk(undefined);
};

const getPreferredActiveOrganizationId = (
	organizationIds: string[],
	currentActiveOrganizationId?: string | null,
): string | null => {
	const allowedOrganizationIds = new Set(organizationIds);
	if (currentActiveOrganizationId && allowedOrganizationIds.has(currentActiveOrganizationId)) {
		return currentActiveOrganizationId;
	}

	return organizationIds[0] ?? null;
};

const toUserPayload = (
	user: {
		id: string;
		role: UserPayload['role'];
		contact: {
			firstName: string | null;
			lastName: string | null;
			email: string | null;
		};
		activeOrganization: {
			id: string;
		} | null;
	},
	organizationIds: string[],
): UserPayload => ({
	id: user.id,
	firstName: user.contact.firstName,
	lastName: user.contact.lastName,
	email: user.contact.email,
	role: user.role,
	organizationId: user.activeOrganization?.id ?? null,
	organizationIds,
});
