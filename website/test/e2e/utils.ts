import { prisma } from '@/lib/database/prisma';
import { expect, Locator, Page } from '@playwright/test';

export const findFirebaseUserByEmail = async (email: string) => {
	const { findFirebaseUserByEmail: findUser } = await import('@/modules/auth/auth.service');

	return findUser(email);
};

export const deleteFirebaseEmailsIfExist = async (...emails: string[]) => {
	const { deleteFirebaseUserByEmailIfExists } = await import('@/modules/auth/auth.service');
	for (const email of emails) {
		await deleteFirebaseUserByEmailIfExists(email);
	}
};

export const getRecipientProgramAndLocalPartnerByName = async (firstName: string, lastName: string) => {
	return prisma.recipient.findFirst({
		where: {
			contact: {
				firstName,
				lastName,
			},
		},
		select: {
			program: { select: { name: true } },
			localPartner: { select: { name: true } },
		},
	});
};

export const getRecipientIdByName = async (firstName: string, lastName: string) => {
	return prisma.recipient.findFirst({
		where: {
			contact: {
				firstName,
				lastName,
			},
		},
		select: {
			id: true,
		},
	});
};

export const getCandidateByName = async (firstName: string, lastName: string) => {
	return prisma.recipient.findFirst({
		where: {
			programId: null,
			contact: {
				firstName,
				lastName,
			},
		},
		select: {
			id: true,
			localPartner: { select: { name: true } },
			paymentInformation: {
				select: {
					code: true,
					phone: { select: { number: true } },
				},
			},
		},
	});
};

// Without a Storyblok story (the fixtures have none), a campaign is shown by its slug
export const shownCampaignTitle = (slug: string | null) => {
	if (!slug) {
		throw new Error('Seeded campaign without slug');
	}

	return slug;
};

export const assertContactExistsByEmail = async (email: string) => {
	await prisma.contact.findUniqueOrThrow({
		where: {
			email,
		},
	});
};

export const clickDataTableActionItem = async (page: Page, actionItemTestId: string) => {
	// Some pages render the table twice (one copy hidden), so only visible matches count
	const actionButton = page.getByTestId('data-table-actions-button').filter({ visible: true });
	const actionItem = page.getByTestId(actionItemTestId).filter({ visible: true });

	// count() doesn't wait, so wait for the toolbar first or a not yet rendered trigger counts as "no dropdown"
	await actionButton.or(actionItem).first().waitFor();

	// If there's only one action, we render a primary button directly instead of the dropdown.
	// The dropdown also stays open after a dialog opened from it closes, blocking clicks on its trigger.
	if ((await actionButton.count()) === 0 || (await actionItem.isVisible())) {
		await actionItem.click();

		return;
	}

	await actionButton.click();
	try {
		await actionItem.click({ timeout: 3000 });
	} catch {
		await actionButton.click({ force: true });
		await actionItem.click();
	}
};

const scrollToBottomAndTop = async (page: Page) => {
	await page.evaluate(() => {
		window.scrollTo(0, document.body.scrollHeight);
	});
	await page.evaluate(() => {
		window.scrollTo(0, 0);
	});
};

const isPage = (target: Page | Locator): target is Page => {
	return 'goto' in target;
};

export const expectToHaveScreenshot = async (target: Page | Locator, scrollBeforeScreenshot = false) => {
	const page = isPage(target) ? target : target.page();
	if (scrollBeforeScreenshot) {
		await scrollToBottomAndTop(page);
	}
	if (isPage(target)) {
		await expect(target).toHaveScreenshot({ fullPage: true });

		return;
	}
	await expect(target).toHaveScreenshot();
};
