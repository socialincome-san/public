'use client';

import { UserDialog } from '@/app/portal/admin/users/user-dialog';
import { ConfiguredDataTableClient } from '@/components/data-table/clients/configured-data-table-client';
import { makeOrganizationMemberColumns } from '@/components/data-table/columns/organization-members';
import { organizationMembersTableConfig } from '@/components/data-table/configs/organization-members-table.config';
import { useRecordDialog } from '@/components/data-table/hooks/use-record-dialog';
import type { TableQueryState } from '@/components/data-table/query-state';
import { handleResult } from '@/lib/result-client';
import { retrieveErrorMessage } from '@/lib/utils/error-message';
import { renameActiveOrganizationAction } from '@/modules/organizations/organization.actions';
import type { OrganizationMemberTableViewRow } from '@/modules/organizations/organization.types';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@socialincome/design-system/actions/button/button';
import { Alert, AlertDescription, AlertTitle } from '@socialincome/design-system/feedback/alert/alert';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@socialincome/design-system/forms/form/form';
import { Input } from '@socialincome/design-system/forms/input/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@socialincome/design-system/overlays/dialog/dialog';
import { PencilIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

type MembersTableProps = {
	rows: OrganizationMemberTableViewRow[];
	error: string | null;
	organizationName: string;
	canEditUsers: boolean;
	query?: TableQueryState & { totalRows: number };
};

const renameOrganizationSchema = z.object({
	name: z.string().trim().min(1, 'Organization name is required.'),
});

type RenameOrganizationFormValues = z.infer<typeof renameOrganizationSchema>;

export default function MembersTable({ rows, error, organizationName, canEditUsers, query }: MembersTableProps) {
	const { recordId: userId, open: isUserDialogOpen, openRecord, onOpenChange } = useRecordDialog('userId');
	const [isRenameDialogOpen, setIsRenameDialogOpen] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [isPending, startTransition] = useTransition();
	const form = useForm<RenameOrganizationFormValues>({
		resolver: zodResolver(renameOrganizationSchema),
		defaultValues: {
			name: organizationName,
		},
	});

	const actionMenuItems = [
		{
			label: 'Rename organization',
			icon: <PencilIcon className="size-4" />,
			onSelect: () => {
				setErrorMessage(null);
				form.reset({ name: organizationName });
				setIsRenameDialogOpen(true);
			},
		},
	];

	const onSubmit = ({ name }: RenameOrganizationFormValues) => {
		startTransition(async () => {
			const result = await renameActiveOrganizationAction({ name });
			handleResult(result, {
				onSuccess: () => {
					setIsRenameDialogOpen(false);
					setErrorMessage(null);
				},
				onError: (renameError) => {
					setErrorMessage(`Error renaming organization: ${retrieveErrorMessage(renameError)}`);
					console.error('Rename Organization Error', { error: renameError });
				},
			});
		});
	};

	return (
		<>
			<ConfiguredDataTableClient
				config={{
					...organizationMembersTableConfig,
					title: `Members of ${organizationName}`,
					makeColumns: () => makeOrganizationMemberColumns(canEditUsers),
				}}
				titleInfoTooltip="Shows members of your active organization."
				rows={rows}
				error={error}
				query={query}
				actionMenuItems={actionMenuItems}
				onRowClick={canEditUsers ? (row) => openRecord(row.id) : undefined}
			/>

			{canEditUsers && <UserDialog open={isUserDialogOpen} onOpenChange={onOpenChange} userId={userId} />}

			<Dialog open={isRenameDialogOpen} onOpenChange={setIsRenameDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Rename organization</DialogTitle>
					</DialogHeader>

					{errorMessage && (
						<Alert variant="destructive">
							<AlertTitle>Error</AlertTitle>
							<AlertDescription>{errorMessage}</AlertDescription>
						</Alert>
					)}

					<Form {...form}>
						<form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
							<FormField
								control={form.control}
								name="name"
								render={({ field }) => (
									<FormItem>
										<FormLabel>Organization name</FormLabel>
										<FormControl>
											<Input {...field} disabled={isPending} />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>

							<div className="flex justify-end gap-2">
								<Button type="button" variant="outline" onClick={() => setIsRenameDialogOpen(false)} disabled={isPending}>
									Cancel
								</Button>
								<Button type="submit" disabled={isPending}>
									Save
								</Button>
							</div>
						</form>
					</Form>
				</DialogContent>
			</Dialog>
		</>
	);
}
