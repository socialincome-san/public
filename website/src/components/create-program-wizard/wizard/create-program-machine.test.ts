import { CountryCode } from '@/generated/prisma/enums';
import { CountryCondition, type ProgramCountryFeasibilityRow } from '@/modules/countries/country.types';
import type {
	ProgramCreateInput as CreateProgramInput,
	PublicOnboardingUserDetailsInput as PublicOnboardingUserDetails,
} from '@/modules/programs/program.schemas';
import type { ProgramBudgetCalculation } from '@/modules/programs/program.types';
import { createActor, fromPromise, waitFor } from 'xstate';
import { createProgramWizardMachine } from './create-program-machine';

jest.mock('@/modules/candidates/candidate.actions', () => ({
	getCandidateCountAction: jest.fn(),
}));
jest.mock('@/modules/countries/country.actions', () => ({
	getProgramCountryFeasibilityAction: jest.fn(),
}));
jest.mock('@/modules/focuses/focus.actions', () => ({
	getFocusOptionsAction: jest.fn(),
}));
jest.mock('@/modules/local-partners/local-partner.actions', () => ({
	getLocalPartnerOptionsAction: jest.fn(),
}));
jest.mock('@/modules/programs/program.actions', () => ({
	createProgramAction: jest.fn(),
	calculateProgramBudgetAction: jest.fn(),
}));
jest.mock('@/modules/auth/auth.actions', () => ({
	getIsAuthenticatedUserAction: jest.fn(),
}));

type SaveProgramInput = {
	programInput: CreateProgramInput;
	userDetails?: PublicOnboardingUserDetails;
};

type LoadCountriesOutput = {
	countries: ProgramCountryFeasibilityRow[];
	focusOptions: { id: string; name: string }[];
	focusOptionsError: string | undefined;
	localPartnerOptions: { id: string; name: string }[];
	localPartnerOptionsError: string | undefined;
	isAuthenticated: boolean;
};

const metFeasibility = {
	condition: CountryCondition.MET,
	details: { translationKey: 'met' },
};

const countryRow: ProgramCountryFeasibilityRow = {
	id: 'country-sl',
	country: {
		isoCode: CountryCode.SL,
		isActive: true,
		currency: 'USD',
		defaultPayoutAmount: 32,
	},
	stats: { programCount: 1, recipientCount: 1, candidateCount: 10 },
	cash: metFeasibility,
	mobileMoney: metFeasibility,
	mobileNetwork: metFeasibility,
	sanctions: metFeasibility,
};

const otherCountryRow: ProgramCountryFeasibilityRow = {
	...countryRow,
	id: 'country-gh',
	country: { isoCode: CountryCode.GH, isActive: true, currency: 'GHS', defaultPayoutAmount: 500 },
};

type CreateWizardActorOptions = {
	isAuthenticated: boolean;
	initialCountryCode?: CountryCode;
	countries?: ProgramCountryFeasibilityRow[];
	resolvedIsAuthenticated?: boolean;
	onSave?: (input: SaveProgramInput) => void;
};

const createWizardActor = ({
	isAuthenticated,
	initialCountryCode,
	countries = [countryRow, otherCountryRow],
	resolvedIsAuthenticated = isAuthenticated,
	onSave,
}: CreateWizardActorOptions) => {
	const machine = createProgramWizardMachine.provide({
		actors: {
			loadCountries: fromPromise((): Promise<LoadCountriesOutput> =>
				Promise.resolve({
					countries,
					focusOptions: [],
					focusOptionsError: undefined,
					localPartnerOptions: [{ id: 'partner-1', name: 'Partner One' }],
					localPartnerOptionsError: undefined,
					isAuthenticated: resolvedIsAuthenticated,
				}),
			),
			loadCandidateCounts: fromPromise(() =>
				Promise.resolve({
					total: 10,
					filtered: 10,
				}),
			),
			loadBudgetPreview: fromPromise((): Promise<ProgramBudgetCalculation> =>
				Promise.resolve({
					calculatedTotalBudget: 23040,
					displayMonthlyCost: 640,
					exchangeRateText: undefined,
					payoutToDisplayRate: 0.0417,
					totalBudgetTooltipText: 'tooltip',
					payoutPerIntervalMin: 16,
					payoutPerIntervalMax: 64,
				}),
			),
			saveProgram: fromPromise(({ input }: { input: SaveProgramInput }) => {
				onSave?.(input);

				return Promise.resolve('program-1');
			}),
		},
	});

	return createActor(machine, { input: { isAuthenticated, initialCountryCode } }).start();
};

const walkToBudget = async (actor: ReturnType<typeof createWizardActor>) => {
	actor.send({ type: 'OPEN' });
	await waitFor(actor, (state) => state.matches('countrySelection'));

	actor.send({ type: 'SELECT_COUNTRY', id: 'country-sl' });
	actor.send({ type: 'NEXT' });
	await waitFor(actor, (state) => state.matches('programSetup') && !state.context.isCountingRecipients);

	actor.send({ type: 'SELECT_RECIPIENT_APPROACH', value: 'universal' });
	await waitFor(actor, (state) => state.matches('programSetup') && !state.context.isCountingRecipients);

	actor.send({ type: 'NEXT' });
	await waitFor(actor, (state) => state.matches('budget') && !state.context.isCalculatingBudget);
};

describe('createProgramWizardMachine', () => {
	test('skips account details and omits userDetails when authenticated', async () => {
		let savedInput: SaveProgramInput | undefined;
		const actor = createWizardActor({
			isAuthenticated: true,
			onSave: (input) => {
				savedInput = input;
			},
		});

		await walkToBudget(actor);
		expect(actor.getSnapshot().context.payoutToDisplayRate).toBe(0.0417);
		actor.send({ type: 'NEXT' });

		await waitFor(actor, (state) => state.matches('closed'));
		expect(savedInput?.userDetails).toBeUndefined();
		expect(savedInput?.programInput.countryId).toBe('country-sl');
		expect(savedInput?.programInput.targetLocalPartnerIds).toEqual([]);

		actor.stop();
	});

	test('includes selected local partners in the program input', async () => {
		let savedInput: SaveProgramInput | undefined;
		const actor = createWizardActor({
			isAuthenticated: true,
			onSave: (input) => {
				savedInput = input;
			},
		});

		actor.send({ type: 'OPEN' });
		await waitFor(actor, (state) => state.matches('countrySelection'));
		actor.send({ type: 'SELECT_COUNTRY', id: 'country-sl' });
		actor.send({ type: 'NEXT' });
		await waitFor(actor, (state) => state.matches('programSetup') && !state.context.isCountingRecipients);
		actor.send({ type: 'SELECT_RECIPIENT_APPROACH', value: 'targeted' });
		await waitFor(actor, (state) => state.matches('programSetup') && !state.context.isCountingRecipients);
		actor.send({ type: 'TOGGLE_TARGET_LOCAL_PARTNER', localPartnerId: 'partner-1' });
		await waitFor(actor, (state) => state.matches('programSetup') && !state.context.isCountingRecipients);
		actor.send({ type: 'NEXT' });
		await waitFor(actor, (state) => state.matches('budget') && !state.context.isCalculatingBudget);
		actor.send({ type: 'NEXT' });
		await waitFor(actor, (state) => state.matches('closed'));

		expect(savedInput?.programInput.targetLocalPartnerIds).toEqual(['partner-1']);
		actor.stop();
	});

	test('goes to account details when unauthenticated', async () => {
		const actor = createWizardActor({ isAuthenticated: false });

		await walkToBudget(actor);
		actor.send({ type: 'NEXT' });

		expect(actor.getSnapshot().matches('accountDetails')).toBe(true);

		actor.stop();
	});

	test('opens with the given country chosen and keeps a choice the visitor made since', async () => {
		const actor = createWizardActor({ isAuthenticated: true, initialCountryCode: CountryCode.GH });

		actor.send({ type: 'OPEN' });
		await waitFor(actor, (state) => state.matches('countrySelection'));

		expect(actor.getSnapshot().context).toMatchObject({
			selectedCountryId: 'country-gh',
			payoutCurrency: 'GHS',
			payoutPerInterval: 500,
			defaultPayoutPerInterval: 500,
		});

		actor.send({ type: 'SELECT_COUNTRY', id: 'country-sl' });
		actor.send({ type: 'CLOSE' });
		actor.send({ type: 'OPEN' });
		await waitFor(actor, (state) => state.matches('countrySelection'));

		expect(actor.getSnapshot().context.selectedCountryId).toBe('country-sl');

		actor.stop();
	});

	test('opens without a choice when the given country is not active', async () => {
		const inactiveRow = { ...otherCountryRow, country: { ...otherCountryRow.country, isActive: false } };
		const actor = createWizardActor({
			isAuthenticated: true,
			initialCountryCode: CountryCode.GH,
			countries: [countryRow, inactiveRow],
		});

		actor.send({ type: 'OPEN' });
		await waitFor(actor, (state) => state.matches('countrySelection'));

		expect(actor.getSnapshot().context.selectedCountryId).toBeNull();

		actor.stop();
	});

	test('opens without a choice when no country is given', async () => {
		const actor = createWizardActor({ isAuthenticated: true });

		actor.send({ type: 'OPEN' });
		await waitFor(actor, (state) => state.matches('countrySelection'));

		expect(actor.getSnapshot().context.selectedCountryId).toBeNull();

		actor.stop();
	});

	test('skips account details when authentication is resolved on open', async () => {
		let savedInput: SaveProgramInput | undefined;
		const actor = createWizardActor({
			isAuthenticated: false,
			resolvedIsAuthenticated: true,
			onSave: (input) => {
				savedInput = input;
			},
		});

		await walkToBudget(actor);
		actor.send({ type: 'NEXT' });

		await waitFor(actor, (state) => state.matches('closed'));
		expect(savedInput?.userDetails).toBeUndefined();

		actor.stop();
	});
});
