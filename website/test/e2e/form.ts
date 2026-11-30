import { expect, type Page } from '@playwright/test';

/** The dynamic form of the portal's record dialogs. Field names are those of `form-item-<name>`, e.g. `contact.email`. */
export type Form = ReturnType<typeof createForm>;

export const createForm = (page: Page) => {
	const field = (name: string) => page.getByTestId(`form-item-${name}`);

	// A dialog of an existing record loads it behind an overlay and then resets the form, so act only afterwards.
	// Nested fields (section.field) are hidden until their accordion section is opened.
	const reveal = async (name: string) => {
		await page.getByTestId('dynamic-form').waitFor();
		await expect(page.getByLabel('Loading')).toHaveCount(0);

		const [section] = name.split('.');
		const trigger = page.getByTestId(`form-accordion-trigger-${section}`);
		if (section !== name && (await trigger.getAttribute('aria-expanded')) !== 'true') {
			await trigger.click();
		}
	};

	const saveButton = page.getByRole('button', { name: 'Save' });

	return {
		field,

		/** Fills text inputs, opening their sections first. */
		fill: async (values: Record<string, string>) => {
			for (const [name, value] of Object.entries(values)) {
				await reveal(name);
				await field(name).locator('input').fill(value);
			}
		},

		clear: async (...names: string[]) => {
			for (const name of names) {
				await reveal(name);
				await field(name).locator('input').clear();
			}
		},

		/** Picks the option with this exact name, or the first option without one. */
		select: async (name: string, option?: string) => {
			await reveal(name);
			await field(name).locator('button').first().click();
			await (option ? page.getByRole('option', { name: option, exact: true }) : page.getByRole('option').first()).click();
		},

		/** Makes exactly these options of a multi-select selected. */
		selectMany: async (name: string, labels: string[]) => {
			await reveal(name);
			await field(name).locator('button[role="combobox"]').click();

			const selected = page.locator('[role="option"][aria-label$=", selected"]');
			for (const label of await selected.evaluateAll((options) =>
				options.map((option) => option.getAttribute('aria-label')?.replace(/, selected$/, '') ?? ''),
			)) {
				if (!labels.includes(label)) {
					await page.getByRole('option', { name: `${label}, selected`, exact: true }).click();
				}
			}
			for (const label of labels) {
				const unselected = page.getByRole('option', { name: `${label}, not selected`, exact: true });
				const isSelected = page.getByRole('option', { name: `${label}, selected`, exact: true });
				if ((await unselected.count()) > 0) {
					await unselected.first().click();
				} else if ((await isSelected.count()) === 0) {
					await page.getByRole('option', { name: label, exact: true }).first().click();
				}
			}

			await page.keyboard.press('Escape');
		},

		/** Saves and waits until the dialog has closed, so the server action is done. Fails with the dialog's error. */
		save: async () => {
			await saveButton.click();
			const failure = page.getByRole('alert').filter({ hasText: 'Error saving' });
			await Promise.race([
				page.getByTestId('dynamic-form').waitFor({ state: 'detached' }),
				failure.waitFor().then(async () => {
					throw new Error(await failure.innerText());
				}),
			]);
		},

		/** Deletes the record and waits until the dialog has closed. */
		delete: async () => {
			await page.getByRole('button', { name: 'Delete' }).click();
			await page.getByRole('button', { name: 'Delete permanently' }).click();
			await page.getByTestId('dynamic-form').waitFor({ state: 'detached' });
		},

		/** Saves and expects the form to stay open with this message. */
		saveExpectingError: async (message: string | RegExp) => {
			await saveButton.click();
			await expect(page.getByText(message)).toBeVisible();
			await expect(page.getByTestId('dynamic-form')).toBeVisible();
		},
	};
};
