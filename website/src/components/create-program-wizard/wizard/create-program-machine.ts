import { activeCandidateFilters } from '@/components/candidate-selection/candidate-filters';
import { type CountryCode, Currency, PayoutInterval, Profile } from '@/generated/prisma/enums';
import { EMAIL_REGEX } from '@/lib/utils/regex';
import { getIsAuthenticatedUserAction } from '@/modules/auth/auth.actions';
import { getCandidateCountAction } from '@/modules/candidates/candidate.actions';
import { getProgramCountryFeasibilityAction } from '@/modules/countries/country.actions';
import type { ProgramCountryFeasibilityRow } from '@/modules/countries/country.types';
import { getFocusOptionsAction } from '@/modules/focuses/focus.actions';
import { getLocalPartnerOptionsAction } from '@/modules/local-partners/local-partner.actions';
import { calculateProgramBudgetAction, createProgramAction } from '@/modules/programs/program.actions';
import type {
	ProgramCreateInput as CreateProgramInput,
	PublicOnboardingUserDetailsInput as PublicOnboardingUserDetails,
} from '@/modules/programs/program.schemas';
import { assign, fromPromise, setup } from 'xstate';
import type { RecipientApproachType } from './types';

type CreateProgramMachineTypes = {
	context: {
		// step 1
		countries: ProgramCountryFeasibilityRow[];
		initialCountryCode?: CountryCode;
		selectedCountryId: string | null;
		openCountryRowIds: string[];

		// step 2
		recipientApproach: RecipientApproachType | null;
		targetFocuses: string[];
		focusOptions: { id: string; name: string }[];
		focusOptionsError?: string;
		targetProfiles: Profile[];
		targetLocalPartnerIds: string[];
		localPartnerOptions: { id: string; name: string }[];
		localPartnerOptionsError?: string;

		// step 3
		amountOfRecipients: number;
		totalRecipients: number;
		filteredRecipients: number;
		isCountingRecipients: boolean;

		programDuration: number;
		defaultPayoutPerInterval: number;
		payoutPerInterval: number;
		payoutInterval: PayoutInterval;
		payoutCurrency: Currency;
		displayCurrency: Currency;
		calculatedTotalBudget: number;
		displayMonthlyCost: number;
		exchangeRateText?: string;
		payoutToDisplayRate?: number;
		totalBudgetTooltipText: string;
		payoutPerIntervalMin: number;
		payoutPerIntervalMax: number;
		isCalculatingBudget: boolean;
		customizePayouts: boolean;

		// step 4
		isAuthenticated: boolean;
		contactEmail: string;
		contactFirstName: string;
		contactLastName: string;

		// meta
		createdProgramId?: string;
		error?: string;
	};

	events:
		| { type: 'SELECT_COUNTRY'; id: string }
		| { type: 'TOGGLE_COUNTRY_ROW'; id: string }

		// step 2
		| { type: 'SELECT_RECIPIENT_APPROACH'; value: RecipientApproachType }
		| { type: 'TOGGLE_TARGET_FOCUS'; focus: string }
		| { type: 'TOGGLE_TARGET_PROFILE'; profile: Profile }
		| { type: 'TOGGLE_TARGET_LOCAL_PARTNER'; localPartnerId: string }

		// step 3
		| { type: 'SET_AMOUNT_OF_RECIPIENTS'; value: number }
		| { type: 'SET_PROGRAM_DURATION'; value: number }
		| { type: 'SET_PAYOUT_PER_INTERVAL'; value: number }
		| { type: 'SET_PAYOUT_INTERVAL'; value: PayoutInterval }
		| { type: 'SET_CURRENCY'; value: Currency }
		| { type: 'TOGGLE_CUSTOMIZE_PAYOUTS' }
		| { type: 'NEXT' }
		| { type: 'BACK' }

		// step 4
		| { type: 'SET_CONTACT_EMAIL'; value: string }
		| { type: 'SET_CONTACT_FIRST_NAME'; value: string }
		| { type: 'SET_CONTACT_LAST_NAME'; value: string }

		// meta
		| { type: 'OPEN' }
		| { type: 'CLOSE' }
		| { type: 'RETRY' };

	input: {
		isAuthenticated: boolean;
		// Chosen in step 1 when the wizard opens, e.g. from a button that belongs to one country
		initialCountryCode?: CountryCode;
	};
};

// The payout defaults follow the chosen country
const selectCountry = (context: CreateProgramMachineTypes['context'], selectedCountryId: string) => {
	const selectedCountry = context.countries.find((country) => country.id === selectedCountryId);

	return {
		selectedCountryId,
		payoutPerInterval: selectedCountry?.country.defaultPayoutAmount ?? context.payoutPerInterval,
		defaultPayoutPerInterval: selectedCountry?.country.defaultPayoutAmount ?? context.defaultPayoutPerInterval,
		payoutCurrency: selectedCountry?.country.currency ?? context.payoutCurrency,
	};
};

// setup() only reads the types of this object.
const machineTypes: Partial<CreateProgramMachineTypes> = {};

export const createProgramWizardMachine = setup({
	types: machineTypes,

	actors: {
		loadCountries: fromPromise(async ({ input }: { input: { isAuthenticated: boolean } }) => {
			const [countryResult, focusOptionsResult, localPartnerOptionsResult, isAuthenticated] = await Promise.all([
				getProgramCountryFeasibilityAction(),
				getFocusOptionsAction(),
				getLocalPartnerOptionsAction(),
				input.isAuthenticated
					? Promise.resolve(true)
					: getIsAuthenticatedUserAction().then((result) => result.success && result.data),
			]);
			if (!countryResult.success) {
				throw new Error(countryResult.error);
			}

			return {
				countries: countryResult.data.rows,
				focusOptions: focusOptionsResult.success ? focusOptionsResult.data : [],
				focusOptionsError: focusOptionsResult.success ? undefined : focusOptionsResult.error,
				localPartnerOptions: localPartnerOptionsResult.success ? localPartnerOptionsResult.data : [],
				localPartnerOptionsError: localPartnerOptionsResult.success ? undefined : localPartnerOptionsResult.error,
				isAuthenticated,
			};
		}),

		saveProgram: fromPromise(
			async ({ input }: { input: { programInput: CreateProgramInput; userDetails?: PublicOnboardingUserDetails } }) => {
				const result = await createProgramAction(input.programInput, input.userDetails);
				if (!result.success) {
					throw new Error(result.error);
				}

				return result.data.programId;
			},
		),

		loadCandidateCounts: fromPromise(
			async ({
				input,
			}: {
				input: {
					countryId: string | null;
					focusIds: string[];
					profiles: Profile[];
					localPartnerIds: string[];
				};
			}) => {
				const [total, filtered] = await Promise.all([
					getCandidateCountAction([], [], input.countryId, []),
					getCandidateCountAction(input.focusIds, input.profiles, input.countryId, input.localPartnerIds),
				]);

				if (!total.success) {
					throw new Error(total.error);
				}

				if (!filtered.success) {
					throw new Error(filtered.error);
				}

				return {
					total: total.data.count,
					filtered: filtered.data.count,
				};
			},
		),
		loadBudgetPreview: fromPromise(
			async ({
				input,
			}: {
				input: {
					amountOfRecipients: number;
					programDuration: number;
					defaultPayoutPerInterval: number;
					payoutPerInterval: number;
					payoutInterval: PayoutInterval;
					payoutCurrency: Currency;
					displayCurrency: Currency;
				};
			}) => {
				const result = await calculateProgramBudgetAction(input);
				if (!result.success) {
					throw new Error(result.error);
				}

				return result.data;
			},
		),
	},

	guards: {
		// step 1
		countrySelected: ({ context }) => Boolean(context.selectedCountryId),

		// step 2
		// step 2 → step 3
		programSetupValidWithRecipients: ({ context }) =>
			Boolean(context.recipientApproach) &&
			context.filteredRecipients > 0 &&
			(context.recipientApproach === 'universal' ||
				context.targetFocuses.length > 0 ||
				context.targetProfiles.length > 0 ||
				context.targetLocalPartnerIds.length > 0),

		// step 3
		budgetConfigValid: ({ context }) =>
			context.amountOfRecipients > 0 && context.programDuration > 0 && context.payoutPerInterval > 0,

		// step 3 → 4
		budgetConfigValidAndUnauthenticated: ({ context }) =>
			context.amountOfRecipients > 0 &&
			context.programDuration > 0 &&
			context.payoutPerInterval > 0 &&
			!context.isAuthenticated,
		contactEmailValid: ({ context }) => EMAIL_REGEX.test(context.contactEmail),
		contactNamesValid: ({ context }) =>
			context.contactFirstName.trim().length > 0 && context.contactLastName.trim().length > 0,
		accountDetailsValid: ({ context }) =>
			EMAIL_REGEX.test(context.contactEmail) &&
			context.contactFirstName.trim().length > 0 &&
			context.contactLastName.trim().length > 0,
		isAuthenticatedUser: ({ context }) => context.isAuthenticated,
	},
}).createMachine({
	id: 'createProgramWizard',
	initial: 'closed',

	context: ({ input }) => ({
		// step 1
		countries: [],
		initialCountryCode: input?.initialCountryCode,
		selectedCountryId: null,
		openCountryRowIds: [],

		// step 2
		recipientApproach: null,
		targetFocuses: [],
		focusOptions: [],
		targetProfiles: [],
		targetLocalPartnerIds: [],
		localPartnerOptions: [],

		// step 3
		amountOfRecipients: 20,

		totalRecipients: 0,
		filteredRecipients: 0,
		isCountingRecipients: false,

		programDuration: 36,
		defaultPayoutPerInterval: 32,
		payoutPerInterval: 32,
		payoutInterval: 'monthly',
		payoutCurrency: 'USD',
		displayCurrency: 'CHF',
		calculatedTotalBudget: 23040,
		displayMonthlyCost: 640,
		exchangeRateText: undefined,
		payoutToDisplayRate: undefined,
		totalBudgetTooltipText: "20 recipients x 32 USD payout per interval x 36 monthly intervals = 23'040 USD",
		payoutPerIntervalMin: 16,
		payoutPerIntervalMax: 64,
		isCalculatingBudget: false,
		customizePayouts: false,

		// step 4
		isAuthenticated: input?.isAuthenticated ?? false,
		contactEmail: '',
		contactFirstName: '',
		contactLastName: '',

		// meta
		createdProgramId: undefined,
		error: undefined,
	}),

	states: {
		//step 1
		countrySelection: {
			on: {
				SELECT_COUNTRY: {
					actions: assign(({ context, event }) => selectCountry(context, event.id)),
				},
				TOGGLE_COUNTRY_ROW: {
					actions: assign({
						openCountryRowIds: ({ context, event }) =>
							context.openCountryRowIds.includes(event.id)
								? context.openCountryRowIds.filter((id) => id !== event.id)
								: [...context.openCountryRowIds, event.id],
					}),
				},
				NEXT: { guard: 'countrySelected', target: 'programSetup' },
				CLOSE: 'closed',
			},
		},

		// Step 2
		programSetup: {
			invoke: {
				src: 'loadCandidateCounts',
				input: ({ context }) => ({
					countryId: context.selectedCountryId,
					...activeCandidateFilters(context.recipientApproach, {
						focusIds: context.targetFocuses,
						profiles: context.targetProfiles,
						localPartnerIds: context.targetLocalPartnerIds,
					}),
				}),
				onDone: {
					actions: assign(({ context, event }) => {
						const totalRecipients = event.output.total;
						const filteredRecipients = event.output.filtered;
						const amountOfRecipients =
							context.amountOfRecipients > filteredRecipients ? filteredRecipients : context.amountOfRecipients;

						return {
							totalRecipients,
							filteredRecipients,
							amountOfRecipients,
							isCountingRecipients: false,
						};
					}),
				},
				onError: {
					target: 'error',
				},
			},
			entry: assign({ isCountingRecipients: () => true }),
			on: {
				SELECT_RECIPIENT_APPROACH: {
					actions: assign({
						recipientApproach: ({ event }) => event.value,
						targetFocuses: () => [],
						targetProfiles: () => [],
						targetLocalPartnerIds: () => [],
					}),
					target: 'programSetup',
					reenter: true,
				},
				TOGGLE_TARGET_FOCUS: {
					actions: assign({
						targetFocuses: ({ context, event }) =>
							context.targetFocuses.includes(event.focus)
								? context.targetFocuses.filter((f) => f !== event.focus)
								: [...context.targetFocuses, event.focus],
					}),
					target: 'programSetup',
					reenter: true,
				},
				TOGGLE_TARGET_PROFILE: {
					actions: assign({
						targetProfiles: ({ context, event }) =>
							context.targetProfiles.includes(event.profile)
								? context.targetProfiles.filter((p) => p !== event.profile)
								: [...context.targetProfiles, event.profile],
					}),
					target: 'programSetup',
					reenter: true,
				},
				TOGGLE_TARGET_LOCAL_PARTNER: {
					actions: assign({
						targetLocalPartnerIds: ({ context, event }) =>
							context.targetLocalPartnerIds.includes(event.localPartnerId)
								? context.targetLocalPartnerIds.filter((id) => id !== event.localPartnerId)
								: [...context.targetLocalPartnerIds, event.localPartnerId],
					}),
					target: 'programSetup',
					reenter: true,
				},
				BACK: 'countrySelection',
				NEXT: { guard: 'programSetupValidWithRecipients', target: 'budget' },
				CLOSE: 'closed',
			},
		},

		// Step 3
		budget: {
			entry: assign({ isCalculatingBudget: () => true }),
			invoke: {
				src: 'loadBudgetPreview',
				input: ({ context }) => ({
					amountOfRecipients: context.amountOfRecipients,
					programDuration: context.programDuration,
					defaultPayoutPerInterval: context.defaultPayoutPerInterval,
					payoutPerInterval: context.payoutPerInterval,
					payoutInterval: context.payoutInterval,
					payoutCurrency: context.payoutCurrency,
					displayCurrency: context.displayCurrency,
				}),
				onDone: {
					actions: assign(({ event }) => ({
						calculatedTotalBudget: event.output.calculatedTotalBudget,
						displayMonthlyCost: event.output.displayMonthlyCost,
						exchangeRateText: event.output.exchangeRateText,
						payoutToDisplayRate: event.output.payoutToDisplayRate,
						totalBudgetTooltipText: event.output.totalBudgetTooltipText,
						payoutPerIntervalMin: event.output.payoutPerIntervalMin,
						payoutPerIntervalMax: event.output.payoutPerIntervalMax,
						isCalculatingBudget: false,
					})),
				},
				onError: {
					target: 'error',
					actions: assign({
						error: ({ event }) => (event.error instanceof Error ? event.error.message : 'Failed to calculate budget'),
					}),
				},
			},
			on: {
				SET_AMOUNT_OF_RECIPIENTS: {
					actions: assign({ amountOfRecipients: ({ event }) => event.value }),
					target: 'budget',
					reenter: true,
				},
				TOGGLE_CUSTOMIZE_PAYOUTS: {
					actions: assign({ customizePayouts: ({ context }) => !context.customizePayouts }),
				},
				SET_PROGRAM_DURATION: {
					actions: assign({ programDuration: ({ event }) => event.value }),
					target: 'budget',
					reenter: true,
				},
				SET_PAYOUT_PER_INTERVAL: {
					actions: assign({ payoutPerInterval: ({ event }) => event.value }),
					target: 'budget',
					reenter: true,
				},
				SET_PAYOUT_INTERVAL: {
					actions: assign({ payoutInterval: ({ event }) => event.value }),
					target: 'budget',
					reenter: true,
				},
				SET_CURRENCY: {
					actions: assign({ displayCurrency: ({ event }) => event.value }),
					target: 'budget',
					reenter: true,
				},
				BACK: 'programSetup',
				NEXT: [
					{ guard: 'budgetConfigValidAndUnauthenticated', target: 'accountDetails' },
					{ guard: 'budgetConfigValid', target: 'saving' },
				],
				CLOSE: 'closed',
			},
		},

		// Step 4
		accountDetails: {
			on: {
				SET_CONTACT_EMAIL: {
					actions: assign({ contactEmail: ({ event }) => event.value.trim() }),
				},
				SET_CONTACT_FIRST_NAME: {
					actions: assign({ contactFirstName: ({ event }) => event.value }),
				},
				SET_CONTACT_LAST_NAME: {
					actions: assign({ contactLastName: ({ event }) => event.value }),
				},
				BACK: 'budget',
				NEXT: {
					guard: 'accountDetailsValid',
					target: 'saving',
				},
				CLOSE: 'closed',
			},
		},

		//meta
		closed: {
			on: { OPEN: 'loading' },
		},

		loading: {
			invoke: {
				src: 'loadCountries',
				input: ({ context }) => ({ isAuthenticated: context.isAuthenticated }),
				onDone: {
					target: 'countrySelection',
					actions: [
						assign({
							countries: ({ event }) => event.output.countries,
							focusOptions: ({ event }) => event.output.focusOptions,
							focusOptionsError: ({ event }) => event.output.focusOptionsError,
							localPartnerOptions: ({ event }) => event.output.localPartnerOptions,
							localPartnerOptionsError: ({ event }) => event.output.localPartnerOptionsError,
							isAuthenticated: ({ event }) => event.output.isAuthenticated,
							error: () => undefined,
						}),
						// A choice the visitor made before closing the wizard stays. Step 1 lists active countries only, so an
						// inactive one is not chosen: the visitor could not see or change it
						assign(({ context }) => {
							const initialCountry = context.selectedCountryId
								? undefined
								: context.countries.find(
										(row) => row.country.isActive && row.country.isoCode === context.initialCountryCode,
									);

							return initialCountry ? selectCountry(context, initialCountry.id) : {};
						}),
					],
				},
				onError: {
					target: 'error',
					actions: assign({
						error: ({ event }) => (event.error instanceof Error ? event.error.message : 'Failed to load data'),
					}),
				},
			},
		},

		saving: {
			invoke: {
				src: 'saveProgram',
				input: ({ context }) => ({
					programInput: {
						countryId: context.selectedCountryId!,
						amountOfRecipientsForStart: context.amountOfRecipients,
						programDurationInMonths: context.programDuration,
						payoutPerInterval: context.payoutPerInterval,
						payoutInterval: context.payoutInterval,
						targetFocuses: context.targetFocuses,
						targetProfiles: context.targetProfiles,
						targetLocalPartnerIds: context.targetLocalPartnerIds,
					},
					userDetails: context.isAuthenticated
						? undefined
						: {
								email: context.contactEmail,
								firstName: context.contactFirstName,
								lastName: context.contactLastName,
							},
				}),
				onDone: [
					{
						guard: 'isAuthenticatedUser',
						actions: assign({ createdProgramId: ({ event }) => event.output }),
						target: 'closed',
					},
					{
						actions: assign({ createdProgramId: ({ event }) => event.output }),
						target: 'success',
					},
				],
				onError: {
					target: 'error',
					actions: assign({
						error: ({ event }) => (event.error instanceof Error ? event.error.message : 'Failed to create program'),
					}),
				},
			},
		},
		success: {
			on: {
				CLOSE: 'closed',
			},
		},

		error: {
			on: {
				RETRY: { actions: () => window.location.reload() },
				CLOSE: 'closed',
			},
		},
	},
});
