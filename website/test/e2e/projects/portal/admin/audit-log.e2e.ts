import { prisma } from '@/lib/database/prisma';
import { type Page } from '@playwright/test';
import { expect, test } from '../../../test';
import { clickDataTableActionItem } from '../../../utils';

const findAuditEvents = (recipientId: string) =>
	prisma.auditEvent.findMany({
		where: { entityType: 'recipient', entityId: recipientId },
		orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
		select: { action: true, actorId: true, source: true, snapshot: true },
	});

const openRecipient = async (page: Page, firstName: string) => {
	await page.goto(`/portal/management/recipients?page=1&pageSize=10&search=${encodeURIComponent(firstName)}`);
	await page.getByRole('cell', { name: firstName }).click();
};

test('admin audit log: creating, editing and deleting a recipient is audited', async ({ page, form }) => {
	// Seeding cannot clear the append-only audit_event table, so each run uses a
	// new recipient to start without earlier audit events.
	const firstName = `Audit-${Date.now()}`;
	const lastName = 'Recipient';

	await page.goto('/portal/management/recipients');
	await clickDataTableActionItem(page, 'data-table-action-item-add-new-recipient-manually');
	await form.select('program', 'Sierra Leone Unconditional');
	await form.select('localPartner', 'Local Partner SL Operations');
	await form.fill({ 'contact.firstName': firstName, 'contact.lastName': lastName });
	await form.save();

	const { id: recipientId } = await prisma.recipient.findFirstOrThrow({
		where: { contact: { firstName, lastName } },
		select: { id: true },
	});
	expect(await findAuditEvents(recipientId)).toMatchObject([
		{
			action: 'create',
			actorId: 'user-si-power',
			source: 'portal',
			snapshot: { programId: 'program-si-core-sl', contact: { firstName, lastName } },
		},
	]);

	await openRecipient(page, firstName);
	await form.fill({ successorName: 'Grace', 'contact.lastName': 'Audited' });
	await form.save();

	const afterEdit = await findAuditEvents(recipientId);
	expect(afterEdit).toHaveLength(2);
	expect(afterEdit[1]).toMatchObject({
		action: 'update',
		actorId: 'user-si-power',
		snapshot: { successorName: 'Grace', contact: { firstName, lastName: 'Audited' } },
	});

	const auditLogUrl = `/portal/admin/audit-log?page=1&pageSize=10&search=${encodeURIComponent(recipientId)}`;
	await page.goto(auditLogUrl);
	const rows = page.getByTestId('data-table').getByRole('row').filter({ hasText: firstName });
	await expect(rows).toHaveCount(2);
	await expect(rows.filter({ hasText: 'Created' })).toHaveCount(1);
	const updateRow = rows.filter({ hasText: 'Last name' });
	await expect(updateRow.locator('del', { hasText: 'Recipient' })).toBeVisible();
	await expect(updateRow.locator('ins', { hasText: 'Audited' })).toBeVisible();
	await expect(updateRow.getByText('Successor')).toBeVisible();
	await expect(updateRow.locator('ins', { hasText: 'Grace' })).toBeVisible();
	await expect(updateRow.getByText('si_power_user')).toBeVisible();
	await expect(updateRow.getByText('Portal')).toBeVisible();

	await page.getByTestId('data-table-filters-button').click();
	await page.getByTestId('data-table-filter-changedField-trigger').click();
	await page.getByRole('option', { name: 'Last name', exact: true }).click();
	await expect(page).toHaveURL(/changedField=Last\+name/);
	await expect(rows).toHaveCount(1);
	await expect(updateRow).toBeVisible();
	await page.getByTestId('data-table-filter-changedBy-input').fill('si_power');
	await expect(page).toHaveURL(/changedBy=si_power/);
	await expect(rows).toHaveCount(1);
	await page.getByTestId('data-table-filter-changedBy-input').fill('nobody');
	await expect(rows).toHaveCount(0);

	await openRecipient(page, firstName);
	await form.delete();

	expect(await prisma.recipient.findUnique({ where: { id: recipientId }, select: { id: true } })).toBeNull();
	const afterDelete = await findAuditEvents(recipientId);
	expect(afterDelete).toHaveLength(3);
	expect(afterDelete[2]).toMatchObject({ action: 'delete', actorId: 'user-si-power', snapshot: null });

	await page.goto(auditLogUrl);
	await expect(rows).toHaveCount(3);
	await expect(rows.filter({ hasText: 'Deleted' })).toHaveCount(1);
});
