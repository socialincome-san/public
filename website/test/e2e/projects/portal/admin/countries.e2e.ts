import { prisma } from '@/lib/database/prisma';
import { COUNTRY_OPTIONS } from '@/lib/types/country';
import { bestGuessCurrency } from '@/lib/types/currency';
import type { Page } from '@playwright/test';
import type { Form } from '../../../form';
import { expect, test } from '../../../test';
import { clickDataTableActionItem, expectToHaveScreenshot } from '../../../utils';

const pickUnusedCountryOption = async () => {
	const usedCountries = await prisma.country.findMany({ select: { isoCode: true } });
	const usedCodes = new Set(usedCountries.map((country) => `${country.isoCode}`));

	const option = COUNTRY_OPTIONS.find((countryOption) => !usedCodes.has(countryOption.code));
	if (!option) {
		throw new Error('No unused country option found for e2e test.');
	}

	return { ...option, currency: bestGuessCurrency(option.code) };
};

type CountryOption = Awaited<ReturnType<typeof pickUnusedCountryOption>>;

const addCountry = async (page: Page, form: Form, country: CountryOption) => {
	await page.goto('/portal/admin/countries');
	await clickDataTableActionItem(page, 'data-table-action-item-add-country');
	await form.select('countrySettings.isoCode', country.name);
	await form.select('countrySettings.currency', country.currency);
};

const openCountry = async (page: Page, isoCode: string) => {
	await page.goto(`/portal/admin/countries?page=1&pageSize=10&search=${isoCode}`);
	await expect(page.getByRole('cell', { name: isoCode }).first()).toBeVisible();
	await page.getByTestId('data-table').locator('tbody tr').first().click();
	await expect(page.getByTestId('dynamic-form')).toBeVisible();
};

test('admin countries: page matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/countries?sortBy=isoCode&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin countries: search from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/countries?page=1&pageSize=10&sortBy=isoCode&sortDirection=asc&search=country-liberia');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin countries: sorting from the URL matches screenshot', async ({ page }) => {
	await page.goto('/portal/admin/countries?page=1&pageSize=10&sortBy=isoCode&sortDirection=asc');
	await expect(page.getByTestId('data-table')).toBeVisible();
	await expectToHaveScreenshot(page);
});

test('admin countries: adding a country saves it', async ({ page, form }) => {
	const country = await pickUnusedCountryOption();

	await addCountry(page, form, country);
	await form.fill({ 'countrySettings.defaultPayoutAmount': '123' });
	await form.save();

	const created = await prisma.country.findUniqueOrThrow({
		where: { isoCode: country.code },
		select: { isoCode: true, currency: true, defaultPayoutAmount: true },
	});
	expect({ ...created, defaultPayoutAmount: Number(created.defaultPayoutAmount) }).toEqual({
		isoCode: country.code,
		currency: country.currency,
		defaultPayoutAmount: 123,
	});
});

test('admin countries: a negative default payout amount is rejected', async ({ page, form }) => {
	await addCountry(page, form, await pickUnusedCountryOption());
	await form.fill({ 'countrySettings.defaultPayoutAmount': '-1' });

	await form.saveExpectingError('Default payout amount must be greater than 0.');
});

test('admin countries: editing a country saves it', async ({ page, form }) => {
	const country = await pickUnusedCountryOption();
	const created = await prisma.country.create({
		data: { isoCode: country.code, isActive: true, currency: country.currency, defaultPayoutAmount: 80 },
		select: { id: true },
	});

	await openCountry(page, country.code);
	await form.fill({ 'countrySettings.defaultPayoutAmount': '95' });
	await form.save();

	const updated = await prisma.country.findUniqueOrThrow({
		where: { id: created.id },
		select: { defaultPayoutAmount: true },
	});
	expect(Number(updated.defaultPayoutAmount)).toBe(95);
});

test('admin countries: clearing the source URLs removes the source links', async ({ page, form }) => {
	const country = await pickUnusedCountryOption();
	const created = await prisma.country.create({
		data: {
			isoCode: country.code,
			isActive: true,
			currency: country.currency,
			defaultPayoutAmount: 80,
			microfinanceSourceLink: { create: { text: 'WFP', href: 'https://www.wfp.org' } },
			networkSourceLink: { create: { text: 'ITU', href: 'https://www.itu.int' } },
		},
		select: { id: true },
	});
	const microfinanceSourceHref = 'suitabilityOfCash.microfinanceSourceHref';
	const networkSourceHref = 'mobileNetwork.networkSourceHref';

	await openCountry(page, country.code);
	await expect(form.field(microfinanceSourceHref).locator('input')).toHaveValue('https://www.wfp.org');
	await expect(form.field(networkSourceHref).locator('input')).toHaveValue('https://www.itu.int');

	await form.clear(microfinanceSourceHref, networkSourceHref);
	await form.save();

	expect(
		await prisma.country.findUniqueOrThrow({
			where: { id: created.id },
			select: { microfinanceSourceLink: { select: { id: true } }, networkSourceLink: { select: { id: true } } },
		}),
	).toEqual({ microfinanceSourceLink: null, networkSourceLink: null });

	await page.getByTestId('data-table').locator('tbody tr').first().click();
	await expect(page.getByTestId('dynamic-form')).toBeVisible();
	await expect(form.field(microfinanceSourceHref).locator('input')).toHaveValue('');
	await expect(form.field(networkSourceHref).locator('input')).toHaveValue('');
});

test('admin countries: only root mobile money providers can be mapped', async ({ page, form }) => {
	const country = await pickUnusedCountryOption();

	await addCountry(page, form, country);
	await page.getByTestId('form-accordion-trigger-mobileMoney').click();
	await form.field('mobileMoney.mobileMoneyProviders').locator('button[role="combobox"]').click();

	await expect(page.getByRole('option', { name: 'Orange Money' })).toBeVisible();
	await expect(page.getByRole('option', { name: 'Yellow Money' })).toBeVisible();
	await expect(page.getByRole('option', { name: 'Orange Money SL 🇸🇱' })).toHaveCount(0);
	await expect(page.getByRole('option', { name: 'Orange Money LR 🇱🇷' })).toHaveCount(0);

	await page.keyboard.press('Escape');

	await form.selectMany('mobileMoney.mobileMoneyProviders', ['Orange Money']);
	await form.fill({ 'countrySettings.defaultPayoutAmount': '123' });
	await form.save();

	const mappings = await prisma.countryMobileMoneyProviderMapping.findMany({
		where: { country: { isoCode: country.code } },
		select: { mobileMoneyProviderId: true },
	});
	expect(mappings.map((mapping) => mapping.mobileMoneyProviderId)).toContain('mobile-money-provider-id-1');
});
