import {
	ContributionSourceType,
	ContributionStatus,
	Currency,
	PaymentEventType,
	ProgramPermission,
	type CountryCode,
} from '@/generated/prisma/enums';
import type { Campaign } from '@/generated/storyblok/types/109655/storyblok-components';
import { getSessionAuditContext } from '@/lib/audit/audit-context';
import type { AuditContext } from '@/lib/audit/audit-types';
import { defaultLanguage } from '@/lib/i18n/utils';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { getCountryNameByCode, isValidCountryCode } from '@/lib/types/country';
import { now } from '@/lib/utils/now';
import { START_CHARACTER_REGEX, UNDERSCORE_REGEX } from '@/lib/utils/regex';
import {
	findContributorById,
	getContributorFilterOption,
	getEditableContributorOptions,
	isEditableContributor,
} from '@/modules/contributors/contributor.service';
import { getAccessiblePrograms } from '@/modules/program-access/program-access.service';
import { getCampaigns } from '@/modules/storyblok-content/storyblok-content.cache';
import type { UserSession } from '@/modules/users/user.types';
import type { ISbStoryData } from '@storyblok/js';
import { endOfYear, startOfYear, subDays } from 'date-fns';
import { canListContributions, canReadContribution, canWriteContribution } from './contribution.permissions';
import * as contributionRepository from './contribution.repository.read';
import * as contributionWriteRepository from './contribution.repository.write';
import {
	contributionCreateSchema,
	contributionUpdateSchema,
	type CreateContributionInput,
	type UpdateContributionInput,
} from './contribution.schemas';
import type {
	BankTransferUpsertInput,
	ContributionCountryRow,
	ContributionDateRange,
	ContributionDonationEntry,
	ContributionFilterOptions,
	ContributionFormOptions,
	ContributionPaginatedTableView,
	ContributionPayload,
	ContributionRecord,
	ContributionSourceTotals,
	ContributionSummary,
	ContributionTableQuery,
	ContributionTableViewRow,
	ContributorContributionSummary,
	GlobeContribution,
	PaymentEventCreateData,
	PaymentEventRecord,
	StripeContributionCreateData,
	YourContributionsPaginatedTableView,
	YourContributionsTableQuery,
	YourContributionsTableViewRow,
} from './contribution.types';

const PAYMENT_EVENT_TYPES = [
	PaymentEventType.stripe,
	PaymentEventType.bank_transfer,
	PaymentEventType.benevity,
	PaymentEventType.cash,
	PaymentEventType.raisenow,
] as const;

export const isPaymentTransactionIdTaken = async (transactionId: string): Promise<Result<boolean>> => {
	try {
		const existing = await contributionRepository.findPaymentEventByTransactionId(transactionId);

		return resultOk(Boolean(existing));
	} catch (error) {
		console.error('Could not check payment transaction id', { error });

		return resultFail('Could not check payment transaction id');
	}
};

export const isPaymentTransactionIdUsedByOtherContributor = async (
	transactionId: string,
	contributorId: string,
): Promise<Result<boolean>> => {
	try {
		const existing = await contributionRepository.findPaymentEventByTransactionId(transactionId);

		return resultOk(existing !== null && existing.contribution?.contributorId !== contributorId);
	} catch (error) {
		console.error('Could not check payment transaction owner', { error });

		return resultFail('Could not check payment transaction id');
	}
};

export const getSucceededContributionTotal = async (dateRange?: ContributionDateRange): Promise<Result<number>> => {
	try {
		const aggregate = await contributionRepository.findSucceededContributionTotal(dateRange);

		return resultOk(Number(aggregate._sum.amountChf ?? 0));
	} catch (error) {
		console.error('Could not fetch succeeded contribution total', { error });

		return resultFail('Could not fetch contribution total');
	}
};

export const getSucceededContributionSourceTotals = async (
	dateRange?: ContributionDateRange,
): Promise<Result<ContributionSourceTotals>> => {
	try {
		const rows = await contributionRepository.groupSucceededContributionTotalsBySource(dateRange);
		const totals: ContributionSourceTotals = {
			[ContributionSourceType.individual]: 0,
			[ContributionSourceType.foundation_grant]: 0,
			[ContributionSourceType.corporate_partner]: 0,
		};
		for (const row of rows) {
			totals[row.sourceType] = Number(row._sum.amountChf ?? 0);
		}

		return resultOk(totals);
	} catch (error) {
		console.error('Could not fetch contribution totals by source', { error });

		return resultFail('Could not fetch contribution totals by source');
	}
};

export const getSucceededContributionSummary = async (
	dateRange: ContributionDateRange,
): Promise<Result<ContributionSummary>> => {
	try {
		const aggregate = await contributionRepository.findSucceededContributionSummary(dateRange);

		return resultOk({
			amountChf: Number(aggregate._sum.amountChf ?? 0),
			count: aggregate._count._all,
		});
	} catch (error) {
		console.error('Could not fetch succeeded contribution summary', { error });

		return resultFail('Could not fetch contribution summary');
	}
};

export const getSucceededContributionsByContributorCountry = async (
	dateRange?: ContributionDateRange,
): Promise<Result<ContributionCountryRow[]>> => {
	try {
		const contributions = await contributionRepository.findSucceededContributionsByContributorCountry(dateRange);
		const countryMap = new Map<CountryCode, { totalChf: number; contributors: Set<string> }>();
		for (const contribution of contributions) {
			const country = contribution.contributor.contact?.address?.country;
			if (!country) {
				continue;
			}

			const current = countryMap.get(country);
			if (current) {
				current.totalChf += Number(contribution.amountChf);
				current.contributors.add(contribution.contributorId);
				continue;
			}

			countryMap.set(country, {
				totalChf: Number(contribution.amountChf),
				contributors: new Set([contribution.contributorId]),
			});
		}

		return resultOk(
			[...countryMap.entries()].map(([countryCode, data]) => ({
				countryCode,
				totalChf: data.totalChf,
				contributorCount: data.contributors.size,
			})),
		);
	} catch (error) {
		console.error('Could not fetch contributions by contributor country', { error });

		return resultFail('Could not fetch contributions by country');
	}
};

export const getContribution = async (userId: string, contributionId: string): Promise<Result<ContributionPayload>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const contribution = await contributionRepository.findContribution(contributionId);
		if (!contribution) {
			return resultFail('Contribution not found');
		}
		if (!canReadContribution(accessResult.data, contribution.campaign.programId)) {
			return resultFail('Permission denied');
		}

		return resultOk(toContributionPayload(contribution));
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch contribution');
	}
};

export const getPaginatedTableView = async (
	userId: string,
	query: ContributionTableQuery,
): Promise<Result<ContributionPaginatedTableView>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}
		if (!canListContributions(accessResult.data)) {
			return resultOk({
				tableRows: [],
				totalCount: 0,
				filterOptions: { programs: [], campaigns: [], paymentEventTypes: [], contributors: [] },
			});
		}

		const accessibleProgramIds = uniqueProgramIds(
			accessResult.data
				.filter((program) => program.permission === ProgramPermission.operator)
				.map((program) => program.programId),
		);
		if (accessibleProgramIds.length === 0) {
			return resultOk({
				tableRows: [],
				totalCount: 0,
				filterOptions: { programs: [], campaigns: [], paymentEventTypes: [], contributors: [] },
			});
		}

		const search = query.search.trim();
		const selectedProgramId = emptyToUndefined(query.programId);
		const selectedCampaignId = emptyToUndefined(query.campaignId);
		const selectedPaymentEventType = parsePaymentEventType(emptyToUndefined(query.paymentEventType));
		const requestedContributorId = emptyToUndefined(query.contributorId);
		// Unknown or inaccessible contributors are ignored, so the filter never hides rows behind an invisible value
		const [campaignStories, campaigns, contributorOptionResult] = await Promise.all([
			getCampaignStories(),
			contributionRepository.findCampaignsByProgramIds(accessibleProgramIds),
			requestedContributorId ? getContributorFilterOption(requestedContributorId, accessibleProgramIds) : resultOk(null),
		]);
		if (!contributorOptionResult.success) {
			return resultFail(contributorOptionResult.error);
		}
		const contributorOption = contributorOptionResult.data;
		const campaignIds = campaigns.map((campaign) => campaign.id);
		const filterOptions: ContributionFilterOptions = {
			programs: Array.from(
				new Map(
					campaigns
						.filter((campaign) => campaign.program.id && campaign.program.name)
						.map((campaign) => [campaign.program.id, { value: campaign.program.id, label: campaign.program.name }]),
				).values(),
			),
			campaigns: campaigns.map((campaign) => ({
				value: campaign.id,
				label: getCampaignLabel(campaignStories, campaign),
			})),
			paymentEventTypes: PAYMENT_EVENT_TYPES.map((type) => ({
				value: type,
				label:
					type === PaymentEventType.bank_transfer
						? 'Wire transfer'
						: type.replace(UNDERSCORE_REGEX, ' ').replace(START_CHARACTER_REGEX, (character) => character.toUpperCase()),
			})),
			contributors: contributorOption ? [{ value: contributorOption.id, label: contributorOption.name }] : [],
		};
		const filteredCampaignIds = selectedCampaignId
			? campaignIds.filter((id) => id === selectedCampaignId)
			: selectedProgramId
				? campaigns.filter((campaign) => campaign.program.id === selectedProgramId).map((campaign) => campaign.id)
				: campaignIds;
		if (filteredCampaignIds.length === 0) {
			return resultOk({ tableRows: [], totalCount: 0, filterOptions });
		}

		const campaignIdsMatchingTitle = search
			? campaigns
					.filter((campaign) =>
						getCampaignLabel(campaignStories, campaign).toLocaleLowerCase().includes(search.toLocaleLowerCase()),
					)
					.map((campaign) => campaign.id)
			: [];
		const sortByCampaignTitle = query.sortBy === 'campaignTitle';
		const { contributions, totalCount } = await contributionRepository.findContributionTableSource({
			campaignIds: filteredCampaignIds,
			contributorId: contributorOption?.id,
			paymentEventType: selectedPaymentEventType,
			search,
			campaignIdsMatchingTitle,
			query,
			paginate: !sortByCampaignTitle,
		});
		const tableRows: ContributionTableViewRow[] = contributions.map((contribution) => ({
			id: contribution.id,
			firstName: contribution.contributor.contact?.firstName ?? '',
			lastName: contribution.contributor.contact?.lastName ?? '',
			email: contribution.contributor.contact?.email ?? '',
			amount: contribution.amount ? Number(contribution.amount) : 0,
			currency: contribution.currency,
			campaignId: contribution.campaign.id,
			campaignTitle: getCampaignLabel(campaignStories, contribution.campaign),
			paymentEventType: contribution.paymentEvent?.type ?? null,
			programName: contribution.campaign.program?.name ?? null,
			createdAt: contribution.createdAt,
		}));
		if (sortByCampaignTitle) {
			const direction = query.sortDirection === 'asc' ? 1 : -1;
			tableRows.sort((left, right) => direction * left.campaignTitle.localeCompare(right.campaignTitle));
		}
		const paginatedRows = sortByCampaignTitle
			? tableRows.slice((query.page - 1) * query.pageSize, query.page * query.pageSize)
			: tableRows;

		return resultOk({ tableRows: paginatedRows, totalCount, filterOptions });
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch contributions');
	}
};

export const getSucceededForContributorAndYear = async (
	contributorId: string,
	year: number,
): Promise<Result<ContributionDonationEntry[]>> => {
	try {
		const start = startOfYear(new Date(year, 0, 1));
		const end = endOfYear(new Date(year, 0, 1));
		const result = await contributionRepository.findSucceededContributionsForContributorAndYear(contributorId, start, end);

		return resultOk(
			result.map((contribution) => ({
				contributorId: contribution.contributorId,
				amount: Number(contribution.amount),
				currency: contribution.currency,
				amountChf: Number(contribution.amountChf),
				feesChf: Number(contribution.feesChf),
				status: contribution.status,
				createdAt: contribution.createdAt,
			})),
		);
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch contributions for contributor');
	}
};

export const getSucceededContributionYears = async (contributorId: string): Promise<Result<number[]>> => {
	try {
		const contributions = await contributionRepository.findSucceededContributionDates(contributorId);

		return resultOk([...new Set(contributions.map(({ createdAt }) => createdAt.getFullYear()))]);
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch contribution years for contributor');
	}
};

export const hasSucceededContributionsBefore = async (contributorId: string, before: Date): Promise<Result<boolean>> => {
	try {
		return resultOk((await contributionRepository.countSucceededContributionsBefore(contributorId, before)) > 0);
	} catch (error) {
		console.error(error);

		return resultFail('Could not count earlier contributions');
	}
};

export const hasOtherSucceededContributions = async (
	contributorId: string,
	contributionId: string,
	newerIgnoredSince: Date,
): Promise<Result<boolean>> => {
	try {
		const contribution = await contributionRepository.findContributionCreatedAt(contributionId);
		if (!contribution) {
			return resultFail('Could not find contribution');
		}
		const count = await contributionRepository.countOtherSucceededContributions(
			contributorId,
			{ id: contributionId, createdAt: contribution.createdAt },
			newerIgnoredSince,
		);

		return resultOk(count > 0);
	} catch (error) {
		console.error(error);

		return resultFail('Could not count other contributions');
	}
};

export const hasContributionsByEmail = async (email: string, statuses: ContributionStatus[]): Promise<Result<boolean>> => {
	try {
		return resultOk((await contributionRepository.countContributionsByEmail(email, statuses)) > 0);
	} catch (error) {
		console.error(error);

		return resultFail('Could not count contributions');
	}
};

export const hasContributionsByContactId = async (
	contactId: string,
	statuses: ContributionStatus[],
): Promise<Result<boolean>> => {
	try {
		return resultOk((await contributionRepository.countContributionsByContactId(contactId, statuses)) > 0);
	} catch (error) {
		console.error(error);

		return resultFail('Could not count contributions');
	}
};

export const getContributorContributionSummary = async (
	contributorId: string,
): Promise<Result<ContributorContributionSummary>> => {
	try {
		const summary = await contributionRepository.findContributorContributionSummary(contributorId);

		return resultOk({
			totalAmountChf: Number(summary.totalAmountChf ?? 0),
			count: summary.count,
			firstContributionAt: summary.firstContributionAt,
		});
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch contribution summary for contributor');
	}
};

export const getPaginatedYourContributionsTableView = async (
	contributorId: string,
	query: YourContributionsTableQuery,
): Promise<Result<YourContributionsPaginatedTableView>> => {
	try {
		const search = query.search.trim();
		const matchedCurrency = parseCurrency(search);
		const campaignStories = await getCampaignStories();
		const campaignSlugsMatchingTitle = search
			? campaignStories
					.filter((story) => getCampaignTitle(story.content).toLocaleLowerCase().includes(search.toLocaleLowerCase()))
					.map((story) => getCampaignPortalSlug(story.content))
					.filter((slug) => slug.length > 0)
			: [];
		const sortByCampaignTitle = query.sortBy === 'campaignTitle';
		const { contributions, totalCount } = await contributionRepository.findYourContributionTableSource({
			contributorId,
			search,
			matchedCurrency,
			campaignSlugsMatchingTitle,
			query,
			paginate: !sortByCampaignTitle,
		});
		const tableRows: YourContributionsTableViewRow[] = contributions.map((contribution) => ({
			createdAt: contribution.createdAt,
			updatedAt: contribution.updatedAt,
			amount: contribution.amount ? Number(contribution.amount) : 0,
			currency: contribution.currency,
			campaignTitle: contribution.campaign.slug
				? getStoryblokCampaignTitleForSlug(campaignStories, contribution.campaign.slug)
				: '',
			paymentEventType: contribution.paymentEvent?.type ?? null,
			status: contribution.status,
		}));
		if (sortByCampaignTitle) {
			const direction = query.sortDirection === 'asc' ? 1 : -1;
			tableRows.sort((left, right) => direction * left.campaignTitle.localeCompare(right.campaignTitle));
		}
		const paginatedRows = sortByCampaignTitle
			? tableRows.slice((query.page - 1) * query.pageSize, query.page * query.pageSize)
			: tableRows;

		return resultOk({ tableRows: paginatedRows, totalCount });
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch contributions for contributor');
	}
};

export const getRecentSuccessfulContributions = async (days: number): Promise<Result<GlobeContribution[]>> => {
	try {
		const rows = await contributionRepository.findRecentSuccessfulContributions(subDays(now(), days));
		let skipped = 0;
		const contributions: GlobeContribution[] = [];

		for (const row of rows) {
			const countryCode = row.contributor.contact?.address?.country ?? null;
			if (!countryCode || !isValidCountryCode(countryCode)) {
				skipped++;
				continue;
			}
			contributions.push({
				key: `contribution-${contributions.length}`,
				amount: Number(row.amount),
				currency: row.currency,
				contributedAt: row.createdAt.toISOString(),
				countryCode,
				countryName: getCountryNameByCode(countryCode),
			});
		}

		if (skipped > 0) {
			console.warn(`Skipped ${skipped} contributions without a country for globe visualization.`);
		}

		return resultOk(contributions);
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch recent contributions for globe');
	}
};

export const getContributionFormOptions = async (userId: string): Promise<Result<ContributionFormOptions>> => {
	try {
		const accessResult = await getAccessiblePrograms(userId);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const contributorOptionsResult = await getEditableContributorOptions(userId);
		if (!contributorOptionsResult.success) {
			return resultFail(contributorOptionsResult.error);
		}

		const accessibleProgramIds = uniqueProgramIds(
			accessResult.data
				.filter((program) => program.permission === ProgramPermission.operator)
				.map((program) => program.programId),
		);
		if (accessibleProgramIds.length === 0) {
			return resultOk({ contributorOptions: contributorOptionsResult.data, campaignOptions: [] });
		}

		const [campaigns, campaignStories] = await Promise.all([
			contributionRepository.findCampaignsByProgramIds(accessibleProgramIds),
			getCampaignStories(),
		]);

		return resultOk({
			contributorOptions: contributorOptionsResult.data,
			campaignOptions: campaigns.map((campaign) => ({
				id: campaign.id,
				name: getCampaignLabel(campaignStories, campaign),
			})),
		});
	} catch (error) {
		console.error(error);

		return resultFail('Could not fetch contribution form options');
	}
};

export const updateContribution = async (
	session: UserSession,
	input: UpdateContributionInput,
): Promise<Result<ContributionPayload>> => {
	const validatedInputResult = validateUpdateInput(input);
	if (!validatedInputResult.success) {
		return resultFail(validatedInputResult.error);
	}
	const validatedInput = validatedInputResult.data;

	try {
		const accessResult = await getAccessiblePrograms(session.id);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const existing = await contributionRepository.findContributionForUpdate(validatedInput.id);
		if (!existing) {
			return resultFail('Contribution not found');
		}
		if (!canWriteContribution(accessResult.data, existing.campaign.programId)) {
			return resultFail('No permissions to update contribution');
		}

		const referencesResult = await validateReferencesExist({
			contributorId: validatedInput.contributorId,
			campaignId: validatedInput.campaignId,
		});
		if (!referencesResult.success) {
			return resultFail(referencesResult.error);
		}

		const campaign = await contributionRepository.findCampaignById(validatedInput.campaignId);
		if (!campaign) {
			return resultFail('Campaign not found');
		}
		if (!canWriteContribution(accessResult.data, campaign.programId)) {
			return resultFail('Permission denied');
		}
		const contributorResult = await isEditableContributor(session.id, validatedInput.contributorId);
		if (!contributorResult.success) {
			return resultFail(contributorResult.error);
		}
		if (!contributorResult.data) {
			return resultFail('Permission denied');
		}

		const updatedContribution = await contributionWriteRepository.updateContribution(
			getSessionAuditContext(session),
			validatedInput.id,
			validatedInput,
		);

		return resultOk(toContributionPayload(updatedContribution));
	} catch (error) {
		console.error(error);

		return resultFail('Could not update contribution. Please try again later.');
	}
};

export const createContribution = async (
	session: UserSession,
	input: CreateContributionInput,
): Promise<Result<ContributionPayload>> => {
	const validatedInputResult = validateCreateInput(input);
	if (!validatedInputResult.success) {
		return resultFail(validatedInputResult.error);
	}
	const validatedInput = validatedInputResult.data;

	try {
		const accessResult = await getAccessiblePrograms(session.id);
		if (!accessResult.success) {
			return resultFail(accessResult.error);
		}

		const referencesResult = await validateReferencesExist({
			contributorId: validatedInput.contributorId,
			campaignId: validatedInput.campaignId,
		});
		if (!referencesResult.success) {
			return resultFail(referencesResult.error);
		}

		const campaign = await contributionRepository.findCampaignById(validatedInput.campaignId);
		if (!campaign) {
			return resultFail('Campaign not found');
		}
		if (!canWriteContribution(accessResult.data, campaign.programId)) {
			return resultFail('Permission denied');
		}
		const contributorResult = await isEditableContributor(session.id, validatedInput.contributorId);
		if (!contributorResult.success) {
			return resultFail(contributorResult.error);
		}
		if (!contributorResult.data) {
			return resultFail('Permission denied');
		}

		const created = await contributionWriteRepository.createContribution(getSessionAuditContext(session), validatedInput);

		return resultOk(toContributionPayload(created));
	} catch (error) {
		console.error(error);

		return resultFail('Could not create contribution. Please try again later.');
	}
};

export const upsertFromStripeEvent = async (
	audit: AuditContext,
	contributionData: StripeContributionCreateData,
	paymentEventData: PaymentEventCreateData,
	// For a charge whose campaign could only be guessed: an existing contribution keeps the campaign it has.
	options: { keepStoredCampaign?: boolean } = {},
): Promise<Result<ContributionRecord>> => {
	try {
		const existing = await contributionRepository.findPaymentEventByTransactionId(paymentEventData.transactionId);
		// A charge never goes back to pending, so this snapshot was fetched before a parallel webhook stored the outcome.
		if (
			existing?.contribution &&
			existing.contribution.status !== ContributionStatus.pending &&
			contributionData.status === ContributionStatus.pending
		) {
			return resultFail('Stripe charge snapshot is outdated', 409);
		}
		const contribution = existing?.contribution
			? await contributionWriteRepository.updateContributionFromStripe(
					audit,
					existing.contribution.id,
					options.keepStoredCampaign ? { ...contributionData, campaignId: undefined } : contributionData,
					keepStoredCheckoutSessionId(paymentEventData, existing.metadata),
					{ status: existing.contribution.status, metadata: existing.metadata },
				)
			: await contributionWriteRepository.createContributionFromStripe(audit, contributionData, paymentEventData);
		if (!contribution) {
			// A parallel webhook changed this charge after our lookup. The caller retries, which reads it again.
			return resultFail('Stripe payment event changed meanwhile', 409);
		}

		return resultOk(toContributionRecord(contribution));
	} catch (error) {
		// A parallel webhook stored this charge between our lookup and insert. The caller retries with a fresh charge,
		// since writing our snapshot as an update could overwrite newer data.
		if (isDuplicatePaymentEventError(error)) {
			return resultFail('Stripe payment event already exists', 409);
		}
		console.error(error);

		return resultFail('Could not create or update contribution from Stripe event');
	}
};

// Only payment_event.transaction_id can collide here: the contribution and its contribution_id are new.
const isDuplicatePaymentEventError = (error: unknown): boolean =>
	typeof error === 'object' &&
	error !== null &&
	'code' in error &&
	error.code === 'P2002' &&
	'meta' in error &&
	typeof error.meta === 'object' &&
	error.meta !== null &&
	'modelName' in error.meta &&
	error.meta.modelName === 'PaymentEvent';

export const upsertFromBankTransfer = async (
	audit: AuditContext,
	paymentEvent: BankTransferUpsertInput,
): Promise<Result<PaymentEventRecord>> => {
	try {
		const existing = await contributionRepository.findPaymentEventByTransactionId(paymentEvent.transactionId);
		if (existing?.contribution?.status === ContributionStatus.pending) {
			return resultOk(
				await contributionWriteRepository.updateContributionFromBankTransfer(audit, existing.contribution.id, paymentEvent),
			);
		}

		return resultOk(
			await contributionWriteRepository.createContributionFromBankTransfer(audit, paymentEvent, Boolean(existing)),
		);
	} catch (error) {
		console.error(error);

		return resultFail('Could not create payment events with contributions');
	}
};

export const getContributionCampaignIdByTransactionId = async (
	transactionId: string,
	contributorId: string,
): Promise<Result<string | undefined>> => {
	try {
		const existing = await contributionRepository.findPaymentEventByTransactionId(transactionId);

		return resultOk(existing?.contribution?.contributorId === contributorId ? existing.contribution.campaignId : undefined);
	} catch (error) {
		console.error(error);

		return resultFail('Could not load contribution');
	}
};

// The update replaces the stored metadata, so a later charge event whose session lookup failed would erase what
// only the checkout session tells: its ID and where the checkout started.
const CHECKOUT_METADATA_KEYS = ['checkoutSessionId', 'source'] as const;

const keepStoredCheckoutSessionId = (
	paymentEventData: PaymentEventCreateData,
	storedMetadata: unknown,
): PaymentEventCreateData => {
	if (typeof storedMetadata !== 'object' || storedMetadata === null) {
		return paymentEventData;
	}
	const stored: Record<string, unknown> = { ...storedMetadata };
	const kept = Object.fromEntries(
		CHECKOUT_METADATA_KEYS.filter((key) => !paymentEventData.metadata?.[key] && typeof stored[key] === 'string').map(
			(key) => [key, stored[key]],
		),
	);

	return Object.keys(kept).length === 0
		? paymentEventData
		: { ...paymentEventData, metadata: { ...paymentEventData.metadata, ...kept } };
};

const validateCreateInput = (input: CreateContributionInput): Result<CreateContributionInput> => {
	const parsedInput = contributionCreateSchema.safeParse(input);

	return parsedInput.success ? resultOk(parsedInput.data) : resultFail('Invalid input.');
};

const validateUpdateInput = (input: UpdateContributionInput): Result<UpdateContributionInput> => {
	const parsedInput = contributionUpdateSchema.safeParse(input);

	return parsedInput.success ? resultOk(parsedInput.data) : resultFail('Invalid input.');
};

const validateReferencesExist = async (input: { contributorId: string; campaignId: string }): Promise<Result<void>> => {
	const [contributorResult, campaign] = await Promise.all([
		findContributorById(input.contributorId),
		contributionRepository.findCampaignById(input.campaignId),
	]);
	if (!contributorResult.success) {
		return resultFail(contributorResult.error);
	}
	if (!contributorResult.data) {
		return resultFail('Contributor not found.');
	}
	if (!campaign) {
		return resultFail('Campaign not found.');
	}

	return resultOk(undefined);
};

const getCampaignStories = async (): Promise<ISbStoryData<Campaign>[]> => {
	const result = await getCampaigns(defaultLanguage);

	return result.success ? result.data : [];
};

const getCampaignPortalSlug = (campaign: Campaign): string => campaign.portalSlug?.trim() ?? '';

const getCampaignTitle = (campaign: Campaign): string => campaign.title.trim() || getCampaignPortalSlug(campaign);

const getStoryblokCampaignTitleForSlug = (campaigns: ISbStoryData<Campaign>[], slug: string): string => {
	const campaign = campaigns.find((story) => getCampaignPortalSlug(story.content) === slug);

	return campaign ? getCampaignTitle(campaign.content) : slug;
};

const getCampaignLabel = (campaigns: ISbStoryData<Campaign>[], campaign: { id: string; slug: string | null }): string => {
	const slug = campaign.slug?.trim();

	return slug ? getStoryblokCampaignTitleForSlug(campaigns, slug) : `Campaign ${campaign.id}`;
};

const toContributionPayload = (contribution: {
	id: string;
	amount: unknown;
	currency: Currency;
	amountChf: unknown;
	feesChf: unknown;
	status: ContributionStatus;
	sourceType: ContributionSourceType;
	contributor: { id: string };
	campaign: { id: string };
}): ContributionPayload => ({
	id: contribution.id,
	amount: Number(contribution.amount),
	currency: contribution.currency,
	amountChf: Number(contribution.amountChf),
	feesChf: Number(contribution.feesChf),
	status: contribution.status,
	sourceType: contribution.sourceType,
	contributor: contribution.contributor,
	campaign: { id: contribution.campaign.id },
});

const toContributionRecord = (contribution: {
	id: string;
	amount: unknown;
	currency: Currency;
	amountChf: unknown;
	feesChf: unknown;
	status: ContributionStatus;
	sourceType: ContributionSourceType;
	contributorId: string;
	campaignId: string;
	createdAt: Date;
	updatedAt: Date | null;
}): ContributionRecord => ({
	id: contribution.id,
	amount: Number(contribution.amount),
	currency: contribution.currency,
	amountChf: Number(contribution.amountChf),
	feesChf: Number(contribution.feesChf),
	status: contribution.status,
	sourceType: contribution.sourceType,
	contributorId: contribution.contributorId,
	campaignId: contribution.campaignId,
	createdAt: contribution.createdAt,
	updatedAt: contribution.updatedAt,
});

const parsePaymentEventType = (value: string | undefined): PaymentEventType | undefined =>
	PAYMENT_EVENT_TYPES.find((type) => type === value);

const parseCurrency = (value: string): Currency | undefined =>
	Object.values(Currency).find((currency) => currency.toLowerCase() === value.toLowerCase());

const emptyToUndefined = (value: string | undefined): string | undefined => {
	const trimmed = value?.trim();
	if (!trimmed) {
		return undefined;
	}

	return trimmed;
};

const uniqueProgramIds = (programIds: string[]): string[] => Array.from(new Set(programIds));
