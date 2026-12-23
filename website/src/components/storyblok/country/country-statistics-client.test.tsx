/** @jest-environment jsdom */

import enCountries from '@/lib/i18n/locales/en/countries.json';
import enCommon from '@/lib/i18n/locales/en/website-common.json';
import type { CountryStatisticEntry } from '@/modules/countries/country.types';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CountryStatisticsClient } from './country-statistics-client';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia = (): MediaQueryList => ({
	matches: false,
	media: '',
	onchange: null,
	addListener: () => undefined,
	removeListener: () => undefined,
	addEventListener: () => undefined,
	removeEventListener: () => undefined,
	dispatchEvent: () => true,
});

if (!globalThis.ResizeObserver) {
	globalThis.ResizeObserver = class ResizeObserver {
		observe() {
			return undefined;
		}
		unobserve() {
			return undefined;
		}
		disconnect() {
			return undefined;
		}
	};
}

if (!Element.prototype.scrollIntoView) {
	Element.prototype.scrollIntoView = () => undefined;
}

jest.mock('next/image', () => ({
	__esModule: true,
	default: ({ alt, src }: { alt: string; src: string }) => <span data-image-src={src} data-image-alt={alt} />,
}));

const mockToastError = jest.fn<undefined, [string]>();

jest.mock('react-hot-toast', () => ({
	__esModule: true,
	default: { error: (message: string) => mockToastError(message) },
}));

const mockGetCountryStatisticsAction = jest.fn<Promise<unknown>, [unknown]>();

jest.mock('@/modules/countries/country.actions', () => ({
	getCountryStatisticsAction: (input: unknown) => mockGetCountryStatisticsAction(input),
}));

const getMessage = (root: Record<string, unknown>, key: string): string => {
	const value = key.split('.').reduce<unknown>((current, segment) => {
		if (typeof current === 'object' && current !== null && segment in current) {
			return Object.getOwnPropertyDescriptor(current, segment)?.value;
		}

		return undefined;
	}, root);

	return typeof value === 'string' ? value : key;
};

jest.mock('next-intl', () => ({
	useTranslations: (namespace: string) => (key: string, values?: Record<string, string>) => {
		const root = namespace === 'countries' ? enCountries : enCommon;
		let template = getMessage(root, key);
		if (values) {
			for (const [token, replacement] of Object.entries(values)) {
				template = template.replaceAll(`{${token}}`, replacement);
			}
		}

		return template;
	},
}));

const buildEntries = (
	population: number,
	growthRate: number,
	literacyRate: number | null,
	povertyLevel: number | null,
	lifeExpectancy: number,
): CountryStatisticEntry[] => [
	{ key: 'population', labelKey: 'countries-page.statistics.population', format: 'number', value: population },
	{ key: 'growthRate', labelKey: 'countries-page.statistics.growth-rate', format: 'percentage', value: growthRate },
	{ key: 'literacyRate', labelKey: 'countries-page.statistics.literacy-rate', format: 'percentage', value: literacyRate },
	{ key: 'povertyLevel', labelKey: 'countries-page.statistics.poverty-level', format: 'percentage', value: povertyLevel },
	{ key: 'lifeExpectancy', labelKey: 'countries-page.statistics.life-expectancy', format: 'years', value: lifeExpectancy },
];

const slStats = buildEntries(8_819_794, 2.04, null, 41.5, 62);
const chStats = buildEntries(9_092_436, 0.96, null, 0.1, 84);

const baseProps: ComponentProps<typeof CountryStatisticsClient> = {
	programCountryCode: 'SL',
	programCountryName: 'Sierra Leone',
	rows: slStats,
	initialComparisonCodes: ['CH'],
	initialStatistics: { SL: slStats, CH: chStats },
	programCountryCodes: ['LR', 'GH'],
	donorCountryCodes: ['CH', 'DE', 'AT'],
	locale: 'en',
};

describe('CountryStatisticsClient', () => {
	let container: HTMLDivElement;
	let root: Root;

	beforeEach(() => {
		jest.clearAllMocks();
		container = document.createElement('div');
		document.body.appendChild(container);
		root = createRoot(container);
	});

	afterEach(() => {
		act(() => {
			root.unmount();
		});
		container.remove();
	});

	test('renders default comparison without a VS badge and allows adding up to 3 countries and removing added ones', async () => {
		mockGetCountryStatisticsAction.mockResolvedValue({
			success: true,
			data: buildEntries(5_500_000, 2.1, null, null, 61),
		});

		act(() => {
			root.render(<CountryStatisticsClient {...baseProps} />);
		});

		expect(container.textContent).toContain('Sierra Leone');
		expect(container.textContent).toContain('Switzerland');
		expect(container.textContent).not.toMatch(/\bvs\b/i);
		expect(container.querySelector('button[aria-label="Remove Sierra Leone"]')).toBeNull();
		expect(container.querySelector('button[aria-label="Remove Switzerland"]')).not.toBeNull();
		expect(container.textContent).toContain('Tap a country name to change the comparison.');

		const desktopAddButton = Array.from(container.querySelectorAll('button')).find(
			(button) => button.textContent?.includes('Add a country') && button.getAttribute('aria-haspopup') === 'dialog',
		);
		expect(desktopAddButton).toBeDefined();

		act(() => {
			desktopAddButton?.click();
		});

		const popover = document.body.querySelector('[data-slot="popover-content"]');
		expect(popover).not.toBeNull();
		expect(popover?.textContent).toContain('Where we work');
		expect(popover?.textContent).toContain('Where donors live');
		expect(popover?.textContent).toContain('Liberia');
		expect(popover?.textContent).toContain('Germany');
		// Already visible countries must not appear in the desktop picker.
		expect(popover?.textContent).not.toContain('Sierra Leone');
		expect(popover?.textContent).not.toContain('Switzerland');

		const liberiaItem = Array.from(popover?.querySelectorAll('[data-slot="command-item"]') ?? []).find((item) =>
			item.textContent?.includes('Liberia'),
		);
		expect(liberiaItem).toBeDefined();

		await act(async () => {
			liberiaItem?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			await Promise.resolve();
		});

		expect(mockGetCountryStatisticsAction).toHaveBeenCalledWith({ countryCode: 'LR' });
		expect(container.textContent).toContain('Liberia');
		expect(container.textContent).toContain('No data');
		expect(container.textContent).toContain('3 of 3 countries. Remove one to add another.');

		const removeSwitzerland = container.querySelector('button[aria-label="Remove Switzerland"]');
		expect(removeSwitzerland).toBeInstanceOf(HTMLButtonElement);

		act(() => {
			removeSwitzerland?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		});

		expect(container.textContent).not.toContain('3 of 3 countries. Remove one to add another.');
		expect(container.textContent).toContain('Liberia');
	});

	test('renders self-comparison state without a second country column', () => {
		act(() => {
			root.render(
				<CountryStatisticsClient {...baseProps} initialComparisonCodes={[]} initialStatistics={{ SL: slStats }} />,
			);
		});

		expect(container.textContent).toContain('Sierra Leone');
		expect(container.textContent).not.toContain('Switzerland');
		expect(container.textContent).not.toContain('Tap a country name to change the comparison.');
		const addButtons = Array.from(container.querySelectorAll('button')).filter((button) =>
			button.textContent?.includes('Add a country'),
		);
		expect(addButtons.length).toBe(2);
	});

	test('opens mobile picker dialog and replaces the second country without adding a third', async () => {
		mockGetCountryStatisticsAction.mockResolvedValue({
			success: true,
			data: buildEntries(5_500_000, 2.1, null, 50, 61),
		});

		act(() => {
			root.render(<CountryStatisticsClient {...baseProps} />);
		});

		const mobileTrigger = container.querySelector('button[aria-label="Change comparison country (Switzerland)"]');
		expect(mobileTrigger).toBeInstanceOf(HTMLButtonElement);

		act(() => {
			mobileTrigger?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		});

		const dialog = document.body.querySelector('[role="dialog"]');
		expect(dialog).not.toBeNull();
		expect(dialog?.textContent).toContain('Compare Sierra Leone with');
		expect(dialog?.textContent).toContain('Switzerland');

		const liberiaItem = Array.from(dialog?.querySelectorAll('[data-slot="command-item"]') ?? []).find((item) =>
			item.textContent?.includes('Liberia'),
		);
		expect(liberiaItem).toBeDefined();

		await act(async () => {
			liberiaItem?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			await Promise.resolve();
		});

		expect(container.querySelector('button[aria-label="Change comparison country (Liberia)"]')).not.toBeNull();
		expect(container.querySelector('button[aria-label="Remove Switzerland"]')).toBeNull();
	});

	const addCountry = async (name: string) => {
		const addButton = Array.from(container.querySelectorAll('button')).find(
			(button) => button.textContent === 'Add a country' && button.dataset.slot === 'popover-trigger',
		);
		act(() => addButton?.click());
		const item = Array.from(document.body.querySelectorAll('[data-slot="popover-content"] [data-slot="command-item"]')).find(
			(option) => option.textContent === name,
		);
		await act(async () => {
			item?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			await Promise.resolve();
		});
	};

	test('keeps each country loading until its own request completes', async () => {
		const resolvers = new Map<unknown, (value: unknown) => void>();
		mockGetCountryStatisticsAction.mockImplementation(
			(input) => new Promise((resolve) => resolvers.set(JSON.stringify(input), resolve)),
		);
		act(() => {
			root.render(<CountryStatisticsClient {...baseProps} initialComparisonCodes={[]} />);
		});

		await addCountry('Liberia');
		await addCountry('Ghana');
		const skeletonCount = () => container.querySelectorAll('td .animate-pulse').length;
		expect(skeletonCount()).toBe(10);

		await act(async () => {
			resolvers.get('{"countryCode":"GH"}')?.({ success: true, data: buildEntries(34_000_000, 1.9, 80, 25, 65) });
			await Promise.resolve();
		});
		expect(container.textContent).toContain('34,000,000');
		expect(skeletonCount()).toBe(5);
	});

	test('removes a country whose statistics could not be loaded', async () => {
		mockGetCountryStatisticsAction.mockRejectedValue(new Error('offline'));
		act(() => {
			root.render(<CountryStatisticsClient {...baseProps} />);
		});

		await addCountry('Liberia');

		expect(mockToastError).toHaveBeenCalledWith('Could not load statistics.');
		expect(container.querySelector('button[aria-label="Remove Liberia"]')).toBeNull();
		expect(container.querySelector('button[aria-label="Remove Switzerland"]')).not.toBeNull();
	});
});
