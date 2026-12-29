import type { CountryCode } from '@/generated/prisma/enums';
import { getSessionAuditContext } from '@/lib/audit/audit-context';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { toSortKey } from '@/lib/utils/to-sort-key';
import {
	countCandidatesForLocalPartners,
	countRecipientsForProgramsAndLocalPartners,
} from '@/modules/recipients/recipient.service';
import { isAdmin } from '@/modules/users/user.service';
import type { UserSession } from '@/modules/users/user.types';
import * as focusRepository from './focus.repository.read';
import * as focusWriteRepository from './focus.repository.write';
import type { FocusCreateInput, FocusUpdateInput } from './focus.schemas';
import type {
	FocusOption,
	FocusPaginatedTableView,
	FocusPayload,
	FocusTableQuery,
	FocusTableViewRow,
	PublicFocusStatsBySlugMap,
} from './focus.types';

type FocusStatsSource = Awaited<ReturnType<typeof focusRepository.findFocusStatsBySlugs>>[number];
type FocusTableSource = Awaited<ReturnType<typeof focusRepository.findFocusTableSource>>['focuses'];
type PublicFocusStats = PublicFocusStatsBySlugMap[string];

export const getFocus = async (userId: string, focusId: string): Promise<Result<FocusPayload>> => {
	try {
		const isAdminResult = await isAdmin(userId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const focus = await focusRepository.findFocusById(focusId);

		return focus ? resultOk(focus) : resultFail('Could not get focus');
	} catch (error) {
		console.error('Could not get focus', { focusId, error });

		return resultFail('Could not get focus');
	}
};

export const getPaginatedFocusTableView = async (
	userId: string,
	query: FocusTableQuery,
): Promise<Result<FocusPaginatedTableView>> => {
	try {
		const isAdminResult = await isAdmin(userId);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const countSortKey = toSortKey(query.sortBy, [
			'programsCount',
			'localPartnersCount',
			'recipientsCount',
			'candidatesCount',
		] as const);
		const { focuses, totalCount } = await focusRepository.findFocusTableSource(query, !countSortKey);
		const tableRows = await buildFocusTableRows(focuses);
		if (!countSortKey) {
			return resultOk({ tableRows, totalCount });
		}

		const direction = query.sortDirection === 'asc' ? 1 : -1;
		const start = (query.page - 1) * query.pageSize;

		return resultOk({
			tableRows: tableRows
				.sort((left, right) => (left[countSortKey] - right[countSortKey]) * direction || left.name.localeCompare(right.name))
				.slice(start, start + query.pageSize),
			totalCount,
		});
	} catch (error) {
		console.error('Could not fetch focuses', { userId, error });

		return resultFail('Could not fetch focuses');
	}
};

export const getFocusOptions = async (): Promise<Result<FocusOption[]>> => {
	try {
		return resultOk(await focusRepository.findFocusOptions());
	} catch (error) {
		console.error('Could not fetch focus options', { error });

		return resultFail('Could not fetch focus options');
	}
};

export const getPublicFocusStatsBySlugs = async (focusSlugs: string[]): Promise<Result<PublicFocusStatsBySlugMap>> => {
	try {
		const normalizedFocusSlugs = [...new Set(focusSlugs.map((focusSlug) => focusSlug.trim()).filter(Boolean))];
		if (normalizedFocusSlugs.length === 0) {
			return resultOk({});
		}

		const focuses = await focusRepository.findFocusStatsBySlugs(normalizedFocusSlugs);
		const statsBySlug: PublicFocusStatsBySlugMap = {};
		const statsResults = await Promise.all(focuses.map(buildPublicFocusStats));
		for (const [index, statsResult] of statsResults.entries()) {
			if (!statsResult.success) {
				return resultFail(statsResult.error);
			}

			const focus = focuses[index];
			if (focus) {
				statsBySlug[focus.slug] = statsResult.data;
			}
		}

		return resultOk(statsBySlug);
	} catch (error) {
		console.error('Could not fetch focus stats by slug', { error });

		return resultFail('Could not fetch focus stats by slug');
	}
};

export const createFocus = async (session: UserSession, input: FocusCreateInput): Promise<Result<FocusPayload>> => {
	try {
		const isAdminResult = await isAdmin(session.id);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const nameConflict = await focusRepository.findFocusByName(input.name);
		if (nameConflict) {
			return resultFail('A focus with this name already exists.');
		}
		const slugConflict = await focusRepository.findFocusBySlug(input.slug);
		if (slugConflict) {
			return resultFail('A focus with this slug already exists.');
		}

		return resultOk(await focusWriteRepository.createFocus(getSessionAuditContext(session), input));
	} catch (error) {
		console.error('Could not create focus', { error });

		return resultFail('Could not create focus. Please try again later.');
	}
};

export const updateFocus = async (session: UserSession, input: FocusUpdateInput): Promise<Result<FocusPayload>> => {
	try {
		const isAdminResult = await isAdmin(session.id);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const existingFocus = await focusRepository.findFocusById(input.id);
		if (!existingFocus) {
			return resultFail('Focus not found');
		}
		if (input.name !== existingFocus.name) {
			const nameConflict = await focusRepository.findFocusByName(input.name);
			if (nameConflict && nameConflict.id !== input.id) {
				return resultFail('A focus with this name already exists.');
			}
		}
		if (input.slug !== existingFocus.slug) {
			const slugConflict = await focusRepository.findFocusBySlug(input.slug);
			if (slugConflict && slugConflict.id !== input.id) {
				return resultFail('A focus with this slug already exists.');
			}
		}

		return resultOk(await focusWriteRepository.updateFocus(getSessionAuditContext(session), input));
	} catch (error) {
		console.error('Could not update focus', { focusId: input.id, error });

		return resultFail('Could not update focus. Please try again later.');
	}
};

export const deleteFocus = async (session: UserSession, focusId: string): Promise<Result<{ id: string }>> => {
	try {
		const isAdminResult = await isAdmin(session.id);
		if (!isAdminResult.success) {
			return resultFail(isAdminResult.error);
		}

		const focus = await focusRepository.findFocusForDeletion(focusId);
		if (!focus) {
			return resultFail('Focus not found');
		}
		if (focus._count.localPartners > 0 || focus._count.programs > 0) {
			return resultFail('Cannot delete focus because it is still in use');
		}

		await focusWriteRepository.deleteFocus(getSessionAuditContext(session), focusId);

		return resultOk({ id: focusId });
	} catch (error) {
		console.error('Could not delete focus', { focusId, error });

		return resultFail('Could not delete focus');
	}
};

// Counts people as the public focus pages do (see buildPublicFocusStats)
const buildFocusTableRows = async (focuses: FocusTableSource): Promise<FocusTableViewRow[]> => {
	const allLocalPartnerIds = [
		...new Set(focuses.flatMap(({ localPartners }) => localPartners.map(({ localPartnerId }) => localPartnerId))),
	];
	const recipientGroups =
		allLocalPartnerIds.length > 0
			? await focusRepository.groupRecipientCountsByLocalPartnerAndProgram(allLocalPartnerIds)
			: [];

	return focuses.map((focus) => {
		const programIds = new Set(focus.programs.map(({ programId }) => programId));
		const localPartnerIds = new Set(focus.localPartners.map(({ localPartnerId }) => localPartnerId));
		let recipientsCount = 0;
		let candidatesCount = 0;
		for (const { localPartnerId, programId, _count } of recipientGroups) {
			if (!localPartnerIds.has(localPartnerId)) {
				continue;
			}
			if (programId === null) {
				candidatesCount += _count._all;
			} else if (programIds.has(programId)) {
				recipientsCount += _count._all;
			}
		}

		return {
			id: focus.id,
			name: focus.name,
			programsCount: programIds.size,
			localPartnersCount: localPartnerIds.size,
			recipientsCount,
			candidatesCount,
			createdAt: focus.createdAt,
		};
	});
};

const buildPublicFocusStats = async (focus: FocusStatsSource): Promise<Result<PublicFocusStats>> => {
	const programIds = [...new Set(focus.programs.map(({ programId }) => programId))];
	const localPartnerIds = [...new Set(focus.localPartners.map(({ localPartnerId }) => localPartnerId))];
	const countryIsoCodes = [
		...new Set(
			focus.programs
				.map(({ program }) => program?.country.isoCode)
				.filter((countryIsoCode): countryIsoCode is CountryCode => countryIsoCode !== undefined),
		),
	];
	const hasLocalPartners = localPartnerIds.length > 0;
	const [recipientsInProgramsResult, candidatesResult] = await Promise.all([
		hasLocalPartners && programIds.length > 0
			? countRecipientsForProgramsAndLocalPartners(programIds, localPartnerIds)
			: Promise.resolve(resultOk(0)),
		hasLocalPartners ? countCandidatesForLocalPartners(localPartnerIds) : Promise.resolve(resultOk(0)),
	]);
	if (!recipientsInProgramsResult.success) {
		return resultFail(recipientsInProgramsResult.error);
	}
	if (!candidatesResult.success) {
		return resultFail(candidatesResult.error);
	}

	return resultOk({
		programsCount: focus._count.programs,
		recipientsInProgramsCount: recipientsInProgramsResult.data,
		candidatesCount: candidatesResult.data,
		countryIsoCodes,
	});
};
