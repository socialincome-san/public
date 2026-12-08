import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { CountryFlag } from '../../data-display/country-flag/country-flag';
import { LocaleCurrencySwitcher } from './locale-currency-switcher';

const meta = {
	title: 'Navigation/LocaleCurrencySwitcher',
	component: LocaleCurrencySwitcher,
	tags: ['autodocs'],
} satisfies Meta<typeof LocaleCurrencySwitcher>;

export default meta;

type Story = StoryObj<typeof LocaleCurrencySwitcher>;

const DETECTED_COUNTRY = 'CH';

const flag = (country: string) => <CountryFlag country={country} size="sm" decorative />;

const countries = [
	{ value: 'DE', label: 'Germany' },
	{ value: 'SL', label: 'Sierra Leone' },
	{ value: 'CH', label: 'Switzerland' },
].map((country) => ({ ...country, icon: flag(country.value) }));

const countryCurrencies: Record<string, string> = { CH: 'CHF', DE: 'EUR' };

type InteractiveSwitcherProps = {
	variant?: 'nav' | 'outline';
	withCountry?: boolean;
	hideCountryCurrency?: boolean;
};

const InteractiveSwitcher = ({ variant, withCountry, hideCountryCurrency }: InteractiveSwitcherProps) => {
	const [open, setOpen] = useState(false);
	const [language, setLanguage] = useState('en');
	const [currency, setCurrency] = useState('USD');
	const [country, setCountry] = useState('auto');
	const visitorCountry = country === 'auto' ? DETECTED_COUNTRY : country;
	const isCountryCurrency = countryCurrencies[visitorCountry] === currency;

	return (
		<LocaleCurrencySwitcher
			ariaLabel="Change language and currency"
			variant={variant}
			icon={withCountry ? flag(visitorCountry) : undefined}
			triggerLabel={hideCountryCurrency && isCountryCurrency ? language.toUpperCase() : undefined}
			open={open}
			onOpenChange={setOpen}
			language={{
				label: 'Language',
				value: language,
				options: ['en', 'de', 'fr', 'it'].map((value) => ({ value, label: value.toUpperCase() })),
				onChange: setLanguage,
			}}
			currency={{
				label: 'Currency',
				value: currency,
				options: ['CHF', 'EUR', 'USD'].map((value) => ({ value, label: value })),
				onChange: setCurrency,
			}}
			country={
				withCountry
					? {
							label: 'Country',
							value: country,
							pinnedOptions: [{ value: 'auto', label: 'Switzerland', hint: 'Automatic', icon: flag(DETECTED_COUNTRY) }],
							options: countries,
							onChange: setCountry,
							searchPlaceholder: 'Search country',
							emptyLabel: 'No country found.',
						}
					: undefined
			}
		/>
	);
};

export const Nav: Story = {
	render: () => <InteractiveSwitcher />,
};

export const Outline: Story = {
	render: () => <InteractiveSwitcher variant="outline" />,
};

export const WithCountry: Story = {
	render: () => <InteractiveSwitcher withCountry />,
};

// The button leaves out the currency when it is the country's own, e.g. CHF in Switzerland.
export const HideCountryCurrency: Story = {
	render: () => <InteractiveSwitcher withCountry hideCountryCurrency />,
};
