/** @jest-environment jsdom */

import { type CountryCode } from '@/generated/prisma/enums';
import enCountries from '@/lib/i18n/locales/en/countries.json';
import enCommon from '@/lib/i18n/locales/en/website-common.json';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CountryStatisticsClient, type CountryStatisticsMetricDefinition } from './country-statistics-client';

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

const metrics: CountryStatisticsMetricDefinition[] = [
	{ key: 'population', labelKey: 'countries-page.statistics.population', format: 'number' },
	{ key: 'growthRate', labelKey: 'countries-page.statistics.growth-rate', format: 'percentage' },
	{ key: 'povertyLevel', labelKey: 'countries-page.statistics.poverty-level', format: 'percentage' },
	{ key: 'lifeExpectancy', labelKey: 'countries-page.statistics.life-expectancy', format: 'years' },
];

const slStats = {
	population: 8_819_794,
	growthRate: 2.04,
	literacyRate: null,
	povertyLevel: 41.5,
	lifeExpectancy: 62,
};

const chStats = {
	population: 9_092_436,
	growthRate: 0.96,
	literacyRate: null,
	povertyLevel: 0.1,
	lifeExpectancy: 84,
};

const baseProps = {
	programCountryCode: 'SL' as CountryCode,
	programCountryName: 'Sierra Leone',
	initialComparisonCodes: ['CH' as CountryCode],
	initialStatsByCode: {
		SL: slStats,
		CH: chStats,
	},
	metrics,
	programCountryCodes: ['LR' as CountryCode, 'GH' as CountryCode],
	donorCountryCodes: ['CH' as CountryCode, 'DE' as CountryCode, 'AT' as CountryCode],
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
			data: [
				{ key: 'population', labelKey: 'countries-page.statistics.population', format: 'number', value: 5_500_000 },
				{ key: 'growthRate', labelKey: 'countries-page.statistics.growth-rate', format: 'percentage', value: 2.1 },
				{ key: 'literacyRate', labelKey: 'countries-page.statistics.literacy-rate', format: 'percentage', value: null },
				{ key: 'povertyLevel', labelKey: 'countries-page.statistics.poverty-level', format: 'percentage', value: null },
				{ key: 'lifeExpectancy', labelKey: 'countries-page.statistics.life-expectancy', format: 'years', value: 61 },
			],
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
				<CountryStatisticsClient {...baseProps} initialComparisonCodes={[]} initialStatsByCode={{ SL: slStats }} />,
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
			data: [
				{ key: 'population', labelKey: 'countries-page.statistics.population', format: 'number', value: 5_500_000 },
				{ key: 'growthRate', labelKey: 'countries-page.statistics.growth-rate', format: 'percentage', value: 2.1 },
				{ key: 'literacyRate', labelKey: 'countries-page.statistics.literacy-rate', format: 'percentage', value: null },
				{ key: 'povertyLevel', labelKey: 'countries-page.statistics.poverty-level', format: 'percentage', value: 50 },
				{ key: 'lifeExpectancy', labelKey: 'countries-page.statistics.life-expectancy', format: 'years', value: 61 },
			],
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
});
