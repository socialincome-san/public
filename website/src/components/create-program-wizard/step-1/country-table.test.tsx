/** @jest-environment jsdom */

import type { CountryCode } from '@/generated/prisma/enums';
import german from '@/lib/i18n/locales/de/countries.json';
import english from '@/lib/i18n/locales/en/countries.json';
import wizardMessages from '@/lib/i18n/locales/en/create-program-wizard.json';
import french from '@/lib/i18n/locales/fr/countries.json';
import italian from '@/lib/i18n/locales/it/countries.json';
import { CountryCondition, type CountryEligibilityRow } from '@/modules/countries/country.types';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CountryTable } from './country-table';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const met: CountryEligibilityRow['cash'] = { condition: CountryCondition.MET, details: { translationKey: 'met' } };

const row = (isoCode: CountryCode): CountryEligibilityRow => ({
	id: isoCode,
	country: { isoCode, isActive: false },
	cash: met,
	mobileMoney: met,
	mobileNetwork: met,
	sanctions: met,
});

const rows = (['CI', 'EG', 'KE', 'SN', 'TD', 'ZA'] as const).map(row);

const countryNames = { en: english, de: german, fr: french, it: italian };

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
	container = document.body.appendChild(document.createElement('div'));
	root = createRoot(container);
});

afterEach(() => {
	act(() => root.unmount());
	container.remove();
});

const renderTable = (language: keyof typeof countryNames) => {
	const messages = { countries: countryNames[language], 'create-program-wizard': wizardMessages };

	act(() =>
		root.render(
			<NextIntlClientProvider locale={language} messages={messages} timeZone="UTC">
				<CountryTable rows={rows} openIds={[]} onToggleRow={jest.fn()} />
			</NextIntlClientProvider>,
		),
	);
};

const search = (value: string) => {
	const input = container.querySelector('input');
	if (!input) {
		throw new Error('Missing search input');
	}
	act(() => {
		// React only notices a new value that is set past its own tracking
		Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value);
		input.dispatchEvent(new Event('input', { bubbles: true }));
	});
};

const shownCountries = () =>
	Array.from(container.querySelectorAll('tbody tr'), (element) => element.querySelector('td')?.textContent);

describe('CountryTable', () => {
	it.each([
		['en', ['Chad', 'Egypt', 'Ivory Coast', 'Kenya', 'Senegal', 'South Africa']],
		['de', ['Ägypten', 'Elfenbeinküste', 'Kenia', 'Senegal', 'Südafrika', 'Tschad']],
		['fr', ['Afrique du Sud', "Côte-d'Ivoire", 'Égypte', 'Kenya', 'Sénégal', 'Tchad']],
		['it', ['Ciad', "Costa d'Avorio", 'Egitto', 'Kenya', 'Senegal', 'Sudafrica']],
	] as const)('lists the %s country names in alphabetical order', (language, expected) => {
		renderTable(language);

		expect(shownCountries()).toEqual(expected);
	});

	it.each([
		['the translated name', 'Südafrika', ['Südafrika']],
		['the translated name without accents', 'agypten', ['Ägypten']],
		['the English name', 'south africa', ['Südafrika']],
		['the English name with accents', "côte d'ivoire", ['Elfenbeinküste']],
		['the ISO code', 'ke', ['Kenia']],
		['a value with surrounding spaces', ' tschad ', ['Tschad']],
	])('finds a country by %s', (_, value, expected) => {
		renderTable('de');
		search(value);

		expect(shownCountries()).toEqual(expected);
	});

	it('shows every country for a blank search', () => {
		renderTable('de');
		search('  ');

		expect(shownCountries()).toHaveLength(rows.length);
	});
});
