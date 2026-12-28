import { ProgramPermission } from '@/generated/prisma/enums';
import { getSessionAuditContext } from '@/lib/audit/audit-context';
import type { AuditContext } from '@/lib/audit/audit-types';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { getCountryNameByCode } from '@/lib/types/country';
import { now } from '@/lib/utils/now';
import { slugify } from '@/lib/utils/string-utils';
import { createDefaultCampaign, deleteProgramCampaigns } from '@/modules/campaigns/campaign.service';
import { assignRandomCandidatesToProgram } from '@/modules/candidates/candidate.service';
import { getCountryIsoCode } from '@/modules/countries/country.service';
import {
	createOrganizationFromEmail,
	getOperatorFallbackOrganizationId,
	getOrganizationReferenceOptions,
	validateOrganizationIds,
} from '@/modules/organizations/organization.service';
import { getAccessiblePrograms } from '@/modules/program-access/program-access.service';
import { removeRecipientsFromProgram } from '@/modules/recipients/recipient.service';
import { detachProgramSurveys } from '@/modules/surveys/survey.service';
import {
	createPublicOnboardingUser,
	getActiveOrganizationId,
	isAdmin,
	isUserEmailAvailable,
} from '@/modules/users/user.service';
import type { UserSession } from '@/modules/users/user.types';
import { isReadyForFirstPayoutInterval } from './program-stats.service';
import { hasOperatorAccess } from './program.permissions';
import * as programRepository from './program.repository.read';
import * as programWriteRepository from './program.repository.write';
import type { ProgramCreateInput, ProgramSettingsUpdateInput, PublicOnboardingUserDetailsInput } from './program.schemas';
import type {
	ProgramPaginatedTableView,
	ProgramSettingsPayload,
	ProgramTableQuery,
	ProgramWallet,
	ProgramWallets,
	PublicPreviewProgram,
	PublicProgramDetails,
	PublicProgramFilterDataMap,
	PublicProgramStats,
	PublicProgramStatsMap,
	PublicProgramTargetFocus,
} from './program.types';

type PublicProgramRecord = NonNullable<Awaited<ReturnType<typeof programRepository.findPublicProgramBySlug>>>;
type PublicProgramStatsRecord = NonNullable<Awaited<ReturnType<typeof programRepository.findPublicProgramStatsById>>>;

export const getPaginatedProgramTableView = async (
	userId: string,
	query: ProgramTableQuery,
): Promise<Result<ProgramPaginatedTableView>> => {
	try {
		const isAdminResult = await isAdmin(userId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const { programs, totalCount } = await programRepository.findPaginatedPrograms(query);

		return resultOk({
			tableRows: programs.map((program) => ({
				id: program.id,
				name: program.name,
				country: program.country.isoCode,
				ownerOrganizations: program.programAccesses
					.filter(({ permission }) => permission === ProgramPermission.owner)
					.map(({ organization }) => organization.name)
					.join(', '),
				operatorOrganizations: program.programAccesses
					.filter(({ permission }) => permission === ProgramPermission.operator)
					.map(({ organization }) => organization.name)
					.join(', '),
				focuses: program.targetFocuses.map(({ focus }) => focus.name).join(', '),
				recipientsCount: program._count.recipients,
				createdAt: program.createdAt,
			})),
			totalCount,
		});
	} catch (error) {
		console.error('Could not fetch programs', { userId, error });

		return resultFail('Could not fetch programs');
	}
};

export const getPublicProgramFilterDataByPortalSlugs = async (
	portalSlugs: string[],
): Promise<Result<PublicProgramFilterDataMap>> => {
	const normalizedSlugs = normalizeSlugs(portalSlugs);
	if (normalizedSlugs.length === 0) {
		return resultOk({});
	}

	try {
		const programs = await programRepository.findPublicProgramFilterDataBySlugs(normalizedSlugs);

		return resultOk(
			Object.fromEntries(
				programs.map((program) => [
					program.slug,
					{
						programId: program.id,
						isConcluded: program.isConcluded,
						countryIsoCode: program.country.isoCode,
						focuses: program.targetFocuses.map(({ focus }) => focus),
						localPartnerSlugs: program.recipients.map(({ localPartner }) => localPartner.slug),
					},
				]),
			),
		);
	} catch (error) {
		console.error('Could not fetch program filter data', { error });

		return resultFail('Could not fetch program filter data');
	}
};

export const getPublicTargetFocusesByProgramId = async (programId: string): Promise<Result<PublicProgramTargetFocus[]>> => {
	const normalizedProgramId = programId.trim();
	if (!normalizedProgramId) {
		return resultFail('Missing program id');
	}

	try {
		const focuses = await programRepository.findPublicTargetFocusesByProgramId(normalizedProgramId);

		return resultOk(focuses.map(({ focus }) => focus));
	} catch (error) {
		console.error('Could not fetch program target focuses', { programId, error });

		return resultFail('Could not fetch program target focuses');
	}
};

export const getProgramWallets = async (userId: string): Promise<Result<ProgramWallets>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		if (accessResult.data.length === 0) {
			return resultOk({ wallets: [] });
		}

		const programs = await programRepository.findProgramWallets(accessResult.data.map(({ programId }) => programId));
		const wallets = await Promise.all(
			programs.map(async (program): Promise<ProgramWallet> => {
				const readinessResult = await isReadyForFirstPayoutInterval(program.id);

				return {
					id: program.id,
					programName: program.name,
					country: program.country.isoCode,
					payoutCurrency: program.country.currency,
					recipientsCount: program.recipients.length,
					totalPayoutsSum: sumPayoutAmounts(program.recipients),
					permission: accessResult.data.some(
						(access) => access.programId === program.id && access.permission === ProgramPermission.operator,
					)
						? ProgramPermission.operator
						: ProgramPermission.owner,
					isReadyForFirstPayouts: readinessResult.success ? readinessResult.data : false,
				};
			}),
		);

		return resultOk({ wallets });
	} catch (error) {
		console.error('Could not fetch program wallets', { userId, error });

		return resultFail('Could not fetch programs');
	}
};

export const getProgramWallet = async (userId: string, programId: string): Promise<Result<ProgramWallet>> => {
	const walletsResult = await getProgramWallets(userId);
	if (!walletsResult.success) {
		return resultFail(walletsResult.error);
	}
	const wallet = walletsResult.data.wallets.find(({ id }) => id === programId);

	return wallet ? resultOk(wallet) : resultFail('Program not found or not accessible');
};

export const getPublicProgramBySlug = async (slug: string): Promise<Result<PublicProgramDetails>> => {
	try {
		const program = await programRepository.findPublicProgramBySlug(slug);

		return program ? resultOk(toPublicProgramDetails(program)) : resultFail('Program not found');
	} catch (error) {
		console.error('Could not load public program', { slug, error });

		return resultFail('Could not load public program');
	}
};

export const getPublicPreviewProgramBySlug = async (slug: string): Promise<Result<PublicPreviewProgram>> => {
	try {
		const program = await programRepository.findPublicPreviewProgramBySlug(slug);

		return program ? resultOk(program) : resultFail('Program not found');
	} catch (error) {
		console.error('Could not load public preview program', { slug, error });

		return resultFail('Could not load public preview program');
	}
};

export const getPublicProgramStatsById = async (programId: string): Promise<Result<PublicProgramStats>> => {
	const normalizedProgramId = programId.trim();
	if (!normalizedProgramId) {
		return resultFail('Missing program id');
	}

	try {
		const program = await programRepository.findPublicProgramStatsById(normalizedProgramId);

		return program ? resultOk(toPublicProgramStats(program)) : resultFail('Program not found');
	} catch (error) {
		console.error('Could not fetch program stats', { programId, error });

		return resultFail('Could not fetch program stats');
	}
};

export const getPublicProgramStatsByProgramPortalSlugs = async (
	portalSlugs: string[],
): Promise<Result<PublicProgramStatsMap>> => {
	const normalizedSlugs = normalizeSlugs(portalSlugs);
	if (normalizedSlugs.length === 0) {
		return resultOk({});
	}

	try {
		const programs = await programRepository.findPublicProgramStatsBySlugs(normalizedSlugs);

		return resultOk(Object.fromEntries(programs.map((program) => [program.slug, toPublicProgramStats(program)])));
	} catch (error) {
		console.error('Could not fetch program stats map', { error });

		return resultFail('Could not fetch program stats map');
	}
};

export const getProgramIdByPortalSlug = async (slug: string): Promise<Result<string>> => {
	try {
		const program = await programRepository.findProgramIdBySlug(slug);

		return program ? resultOk(program.id) : resultFail('Program not found');
	} catch (error) {
		console.error('Could not resolve program id by slug', { slug, error });

		return resultFail('Could not resolve program id by slug');
	}
};

export const getProgramSlugById = async (programId: string): Promise<Result<string>> => {
	try {
		const program = await programRepository.findProgramSlugById(programId);

		return program ? resultOk(program.slug) : resultFail('Program not found');
	} catch (error) {
		console.error('Could not fetch program slug', { programId, error });

		return resultFail('Could not fetch program slug');
	}
};

export const getProgramSettings = async (userId: string, programId: string): Promise<Result<ProgramSettingsPayload>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		const accesses = accessResult.data.filter((access) => access.programId === programId);
		if (accesses.length === 0) {
			return resultFail('Permission denied');
		}
		const permission = accesses.some(({ permission }) => permission === ProgramPermission.operator)
			? ProgramPermission.operator
			: ProgramPermission.owner;
		const program = await programRepository.findProgramSettings(programId);
		if (!program) {
			return resultFail('Program not found');
		}

		return resultOk({
			id: program.id,
			name: program.name,
			slug: program.slug,
			countryId: program.countryId,
			country: program.country,
			amountOfRecipientsForStart: program.amountOfRecipientsForStart,
			coveredByReserves: program.coveredByReserves,
			isConcluded: program.isConcluded,
			hideDonationForm: program.hideDonationForm,
			programDurationInMonths: program.programDurationInMonths,
			payoutPerInterval: Number(program.payoutPerInterval),
			payoutInterval: program.payoutInterval,
			targetFocuses: program.targetFocuses.map(({ focusId }) => focusId),
			targetProfiles: program.targetProfiles,
			ownerOrganizationIds: program.programAccesses
				.filter(({ permission }) => permission === ProgramPermission.owner)
				.map(({ organizationId }) => organizationId),
			operatorOrganizationIds: program.programAccesses
				.filter(({ permission }) => permission === ProgramPermission.operator)
				.map(({ organizationId }) => organizationId),
			createdAt: program.createdAt,
			updatedAt: program.updatedAt,
			permission,
			canEdit: permission === ProgramPermission.operator,
		});
	} catch (error) {
		console.error('Could not load program settings', { userId, programId, error });

		return resultFail('Could not load program settings');
	}
};

export const getProgramOrganizationOptions = async (
	userId: string,
	programId: string,
): Promise<Result<{ id: string; name: string }[]>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		const programAccesses = accessResult.data.filter((access) => access.programId === programId);
		if (programAccesses.length === 0) {
			return resultFail('Permission denied');
		}
		if (programAccesses.some(({ permission }) => permission === ProgramPermission.operator)) {
			return getOrganizationReferenceOptions();
		}

		const organizations = await programRepository.findProgramOrganizationOptions(programId);

		return resultOk(organizations.map(({ organization }) => organization));
	} catch (error) {
		console.error('Could not load program organization options', { userId, programId, error });

		return resultFail('Could not load organization options');
	}
};

export const createProgram = async (
	input: ProgramCreateInput,
	actor: UserSession | PublicOnboardingUserDetailsInput,
): Promise<Result<{ programId: string }>> => {
	try {
		let userId: string;
		let audit: AuditContext;
		if ('type' in actor) {
			userId = actor.id;
			audit = getSessionAuditContext(actor);
		} else {
			const emailAvailableResult = await isUserEmailAvailable(actor.email);
			if (!emailAvailableResult.success) {
				return resultFail(emailAvailableResult.error);
			}
			if (!emailAvailableResult.data) {
				return resultFail('An account with this email already exists. Please log in instead.');
			}
			const organizationResult = await createOrganizationFromEmail(actor.email);
			if (!organizationResult.success) {
				return resultFail(organizationResult.error);
			}
			const userResult = await createPublicOnboardingUser({
				...actor,
				organizationId: organizationResult.data.id,
			});
			if (!userResult.success) {
				return resultFail(userResult.error);
			}
			userId = userResult.data.userId;
			audit = {
				actor: { type: 'user', id: userId, name: `${actor.firstName} ${actor.lastName}` },
				source: 'website',
			};
		}

		const [activeOrganizationResult, countryResult] = await Promise.all([
			getActiveOrganizationId(userId),
			getCountryIsoCode(input.countryId),
		]);
		if (!activeOrganizationResult.success) {
			return resultFail(activeOrganizationResult.error);
		}
		if (!countryResult.success) {
			return resultFail(countryResult.error);
		}

		const operatorOrganizationResult = await getOperatorFallbackOrganizationId(countryResult.data);
		if (!operatorOrganizationResult.success) {
			return resultFail(operatorOrganizationResult.error);
		}

		const programName = `${getCountryNameByCode(countryResult.data)} Program ${Math.floor(10000 + Math.random() * 90000)}`;
		const program = await programWriteRepository.createProgram(audit, input, {
			name: programName,
			slug: slugify(programName),
			ownerOrganizationId: activeOrganizationResult.data,
			operatorOrganizationId: operatorOrganizationResult.data,
		});
		const campaignEndDate = now();
		campaignEndDate.setFullYear(campaignEndDate.getFullYear() + 10);
		const campaignResult = await createDefaultCampaign(
			{ ...audit, metadata: { operation: 'program-creation', programId: program.id } },
			program.id,
			campaignEndDate,
		);
		if (!campaignResult.success) {
			return resultFail(campaignResult.error);
		}
		if (input.amountOfRecipientsForStart > 0) {
			const assignmentResult = await assignRandomCandidatesToProgram(
				{ ...audit, metadata: { operation: 'program-creation', programId: program.id } },
				program.id,
				input.amountOfRecipientsForStart,
				{
					countryCode: countryResult.data,
					focusIds: input.targetFocuses,
					profiles: input.targetProfiles,
					localPartnerIds: input.targetLocalPartnerIds,
				},
			);
			if (!assignmentResult.success) {
				return resultFail(assignmentResult.error);
			}
		}

		return resultOk({ programId: program.id });
	} catch (error) {
		console.error('Could not create program', { error });

		return resultFail('Could not create program');
	}
};

export const updateProgramSettings = async (
	session: UserSession,
	input: ProgramSettingsUpdateInput,
): Promise<Result<{ id: string }>> => {
	try {
		const accessResult = await getAccessiblePrograms(session.id);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		if (!hasOperatorAccess(accessResult.data, input.id)) {
			return resultFail('Permission denied');
		}

		const normalizedSlug = slugify(input.slug);
		const [nameConflict, slugConflict, existingProgram, countryResult] = await Promise.all([
			programRepository.findProgramByName(input.name),
			programRepository.findProgramBySlug(normalizedSlug),
			programRepository.findProgramSettings(input.id),
			getCountryIsoCode(input.countryId),
		]);
		if (nameConflict && nameConflict.id !== input.id) {
			return resultFail('A program with this name already exists.');
		}
		if (slugConflict && slugConflict.id !== input.id) {
			return resultFail('A program with this slug already exists.');
		}
		if (!existingProgram) {
			return resultFail('Program not found');
		}
		if (!countryResult.success) {
			return resultFail(countryResult.error);
		}

		const organizationIds = [...new Set([...input.ownerOrganizationIds, ...input.operatorOrganizationIds])];
		const organizationsResult = await validateOrganizationIds(organizationIds);
		if (!organizationsResult.success) {
			return resultFail(organizationsResult.error);
		}
		if (!organizationsResult.data) {
			return resultFail('One or more selected organizations do not exist.');
		}

		await programWriteRepository.updateProgramSettings(getSessionAuditContext(session), input, normalizedSlug);

		return resultOk({ id: input.id });
	} catch (error) {
		console.error('Could not update program settings', { programId: input.id, error });

		return resultFail('Could not update program settings');
	}
};

/** Replaces which programs an organization owns and operates, as set in the organization form. The caller authorizes. */
export const updateOrganizationProgramAccesses = async (
	audit: AuditContext,
	input: { organizationId: string; ownedProgramIds: string[]; operatedProgramIds: string[] },
): Promise<Result<void>> => {
	try {
		await programWriteRepository.updateOrganizationProgramAccesses(audit, input);

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not update organization program accesses', { organizationId: input.organizationId, error });

		return resultFail('Could not update organization program accesses');
	}
};

export const deleteProgram = async (session: UserSession, programId: string): Promise<Result<void>> => {
	try {
		const accessResult = await getAccessiblePrograms(session.id);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		if (!hasOperatorAccess(accessResult.data, programId)) {
			return resultFail('Permission denied');
		}
		if (!(await programRepository.findProgramNameById(programId))) {
			return resultFail('Program not found');
		}

		const blockers = await programRepository.findProgramDeletionBlockers(programId);
		if (blockers.hasPayouts) {
			return resultFail('Program cannot be deleted because recipients already have payouts.');
		}
		if (blockers.hasContributions) {
			return resultFail('Program cannot be deleted because related campaigns already have contributions.');
		}

		// Campaigns, surveys and recipients belong to other modules, so they are
		// removed in separate steps before the program. Each step is safe to
		// retry after a failed deletion. Campaigns go first: subscriptions or
		// pending claims can block their deletion, and recipients must stay
		// assigned when that happens.
		const deletionAudit: AuditContext = {
			...getSessionAuditContext(session),
			metadata: { operation: 'program-deletion', programId },
		};
		const campaignsResult = await deleteProgramCampaigns(deletionAudit, programId);
		if (!campaignsResult.success) {
			return resultFail(campaignsResult.error);
		}
		const surveysResult = await detachProgramSurveys(deletionAudit, programId);
		if (!surveysResult.success) {
			return resultFail(surveysResult.error);
		}
		const removalResult = await removeRecipientsFromProgram(deletionAudit, programId);
		if (!removalResult.success) {
			return resultFail(removalResult.error);
		}
		await programWriteRepository.deleteProgram(deletionAudit, programId);

		return resultOk(undefined);
	} catch (error) {
		console.error('Could not delete program', { programId, error });

		return resultFail('Could not delete program');
	}
};

const normalizeSlugs = (slugs: string[]): string[] => [...new Set(slugs.map((slug) => slug.trim()).filter(Boolean))];

const sumPayoutAmounts = (recipients: { payouts: { amount: unknown }[] }[]): number =>
	recipients.reduce(
		(recipientTotal, recipient) =>
			recipientTotal + recipient.payouts.reduce((payoutTotal, payout) => payoutTotal + Number(payout.amount ?? 0), 0),
		0,
	);

const sumPayoutAmountsChf = (recipients: { payouts: { amountChf: unknown }[] }[]): number =>
	recipients.reduce(
		(recipientTotal, recipient) =>
			recipientTotal + recipient.payouts.reduce((payoutTotal, payout) => payoutTotal + Number(payout.amountChf ?? 0), 0),
		0,
	);

const toPublicProgramStats = (program: PublicProgramStatsRecord): PublicProgramStats => ({
	campaignsCount: program._count.campaigns,
	recipientsCount: program._count.recipients,
	countryIsoCode: program.country.isoCode,
	payoutCurrency: program.country.currency,
	totalPayoutsSum: sumPayoutAmounts(program.recipients),
	totalPayoutsSumChf: sumPayoutAmountsChf(program.recipients),
	isConcluded: program.isConcluded,
});

const toPublicProgramDetails = (program: PublicProgramRecord): PublicProgramDetails => {
	const ownerAccess = program.programAccesses.find(({ permission }) => permission === ProgramPermission.owner);
	const operatorAccess = program.programAccesses.find(({ permission }) => permission === ProgramPermission.operator);
	let totalPayoutsSum = 0;
	let totalPayoutsCount = 0;
	let completedSurveysCount = 0;
	let earliestStart: Date | null = null;
	const localPartnerCounts = new Map<string, { name: string; slug: string; count: number }>();
	const mobileMoneyProviderCounts = new Map<string, number>();

	for (const recipient of program.recipients) {
		if (recipient.startDate && (!earliestStart || recipient.startDate < earliestStart)) {
			earliestStart = recipient.startDate;
		}
		totalPayoutsSum += sumPayoutAmounts([recipient]);
		totalPayoutsCount += recipient.payouts.length;
		completedSurveysCount += recipient.surveys.length;
		if (recipient.localPartner) {
			const currentCount = localPartnerCounts.get(recipient.localPartner.slug)?.count ?? 0;
			localPartnerCounts.set(recipient.localPartner.slug, {
				...recipient.localPartner,
				count: currentCount + 1,
			});
		}
		const mobileMoneyProviderName = recipient.paymentInformation?.mobileMoneyProvider?.name;
		if (mobileMoneyProviderName) {
			mobileMoneyProviderCounts.set(
				mobileMoneyProviderName,
				(mobileMoneyProviderCounts.get(mobileMoneyProviderName) ?? 0) + 1,
			);
		}
	}

	const localPartners = [...localPartnerCounts.values()]
		.sort((left, right) => right.count - left.count)
		.map(({ name, slug }) => ({ name, slug }));
	const mobileMoneyProviders = [...mobileMoneyProviderCounts.entries()]
		.sort(([, leftCount], [, rightCount]) => rightCount - leftCount)
		.map(([name]) => name);

	return {
		programId: program.id,
		programName: program.name,
		countryIsoCode: program.country.isoCode,
		ownerOrganizationName: ownerAccess?.organization.name ?? null,
		localPartners,
		mobileMoneyProviders,
		operatorOrganizationName: operatorAccess?.organization.name ?? null,
		targetFocuses: program.targetFocuses.map(({ focusId }) => focusId),
		amountOfRecipientsForStart: program.amountOfRecipientsForStart,
		programDurationInMonths: program.programDurationInMonths,
		payoutPerInterval: Number(program.payoutPerInterval),
		payoutCurrency: program.country.currency,
		payoutInterval: program.payoutInterval,
		hideDonationForm: program.hideDonationForm,
		recipientsCount: program.recipients.length,
		totalPayoutsCount,
		totalPayoutsSum,
		completedSurveysCount,
		startedAt: earliestStart,
	};
};
