'use client';

import { useId } from 'react';
import { Button } from '../../actions/button/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../forms/select/select';

type DataTablePaginationProps = {
	startRow: number;
	endRow: number;
	totalRows: number;
	canPreviousPage: boolean;
	canNextPage: boolean;
	onPreviousPage: () => void;
	onNextPage: () => void;
	pageSize: number;
	pageSizeOptions: number[];
	onPageSizeChange: (pageSize: number) => void;
	showRowsPerPageSelector?: boolean;
};

export const DataTablePagination = ({
	startRow,
	endRow,
	totalRows,
	canPreviousPage,
	canNextPage,
	onPreviousPage,
	onNextPage,
	pageSize,
	pageSizeOptions,
	onPageSizeChange,
	showRowsPerPageSelector = true,
}: DataTablePaginationProps) => {
	const rowsPerPageId = useId();
	const pageSizeTriggerId = useId();

	return (
		<div
			className="mt-auto flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
			data-testid="data-table-pagination"
		>
			<div className="flex items-center gap-2">
				{showRowsPerPageSelector ? (
					<>
						<span id={rowsPerPageId} className="text-muted-foreground text-sm">
							Rows per page
						</span>
						<Select value={`${pageSize}`} onValueChange={(value) => onPageSizeChange(Number(value))}>
							<div className="w-20">
								<SelectTrigger
									id={pageSizeTriggerId}
									size="sm"
									// The trigger itself too, so the current page size stays part of the name
									aria-labelledby={`${rowsPerPageId} ${pageSizeTriggerId}`}
									data-testid="data-table-page-size-trigger"
								>
									<SelectValue />
								</SelectTrigger>
							</div>
							<SelectContent>
								{pageSizeOptions.map((size) => (
									<SelectItem key={size} value={`${size}`}>
										{size}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</>
				) : null}
			</div>

			<div className="flex items-center justify-between gap-3 sm:gap-4">
				<Button
					variant="outline"
					size="sm"
					onClick={onPreviousPage}
					disabled={!canPreviousPage}
					data-testid="data-table-pagination-previous"
				>
					Previous
				</Button>
				<span className="text-muted-foreground text-sm" data-testid="data-table-pagination-range">
					{startRow}-{endRow} of {totalRows}
				</span>
				<Button
					variant="outline"
					size="sm"
					onClick={onNextPage}
					disabled={!canNextPage}
					data-testid="data-table-pagination-next"
				>
					Next
				</Button>
			</div>
		</div>
	);
};
