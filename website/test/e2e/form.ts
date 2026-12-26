import { expect, type Page } from '@playwright/test';

/** The dynamic form of the portal's record dialogs. Field names are those of `form-item-<name>`, e.g. `contact.email`. */
export type Form = ReturnType<typeof createForm>;

export const createForm = (page: Page) => {
	const field = (name: string) => page.getByTestId(`form-item-${name}`);

	// A dialog of an existing record starts loading it in a mount effect, shows an overlay meanwhile and then resets
	// the form, so act only afterwards. Two frames let the effect run before the overlay is checked.
	// Nested fields (section.field) are hidden until their accordion section is opened.
	const reveal = async (name: string) => {
		await page.getByTestId('dynamic-form').waitFor();
		await page.evaluate(
			() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))),
		);
		await expect(page.getByLabel('Loading', { exact: true })).toHaveCount(0);

		const [section] = name.split('.');
		const trigger = page.getByTestId(`form-accordion-trigger-${section}`);
		if (section !== name && (await trigger.getAttribute('aria-expanded')) !== 'true') {
			await trigger.click();
		}
	};

	const saveButton = page.getByRole('button', { name: 'Save' });

	// Every dialog words its error differently ("Error saving recipient", "Error updating user", …)
	const closeOrFail = async () => {
		const failure = page.getByRole('alert').filter({ hasText: /^Error/ });
		await Promise.race([
			page.getByTestId('dynamic-form').waitFor({ state: 'detached' }),
			failure.waitFor().then(async () => {
				throw new Error(await failure.innerText());
			}),
		]);
	};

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
			await page.getByRole('option').first().waitFor();

			// Options are named "<label>, selected" or "<label>, not selected"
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
				if ((await unselected.count()) > 0) {
					await unselected.first().click();
				}
				await expect(page.getByRole('option', { name: `${label}, selected`, exact: true })).toHaveCount(1);
			}

			await page.keyboard.press('Escape');
		},

		/** Saves and waits until the dialog has closed, so the server action is done. Fails with the dialog's error. */
		save: async () => {
			await saveButton.click();
			await closeOrFail();
		},

		/** Fails with the dialog's error like `save`. */
		delete: async () => {
			await page.getByRole('button', { name: 'Delete' }).click();
			await page.getByRole('button', { name: 'Delete permanently' }).click();
			await closeOrFail();
		},

		saveExpectingError: async (message: string | RegExp) => {
			await saveButton.click();
			await expect(page.getByText(message)).toBeVisible();
			await expect(page.getByTestId('dynamic-form')).toBeVisible();
		},
	};
};
