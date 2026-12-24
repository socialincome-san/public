import { ChevronDown, Plus, X } from 'lucide-react';
import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';
import { Button } from '../../actions/button/button';

type ComparisonTableRow = { key: string; label: ReactNode };

type ComparisonTableColumn = {
	key: string;
	icon: ReactNode;
	title: ReactNode;
	/** By row key. Leave out while the values load. */
	values?: Record<string, ReactNode>;
};

type ComparedColumn = ComparisonTableColumn & {
	/** Shows a remove button on large screens. */
	remove?: { label: string; onClick: () => void };
	/** Turns the title into a button on small screens. */
	change?: { label: string; onClick: () => void };
};

type ComparisonTableProps = {
	/** Names the table for screen readers. */
	caption: string;
	rows: ComparisonTableRow[];
	baseColumn: ComparisonTableColumn;
	/** Small screens only show the first one. */
	comparedColumns: ComparedColumn[];
	/** A `ComparisonTableAddButton` in a last column on large screens. */
	addSlot?: ReactNode;
	/** The same for small screens, where it only shows while nothing is compared. */
	mobileAddSlot?: ReactNode;
	hint?: ReactNode;
	mobileHint?: ReactNode;
};

const largeScreenCell = 'hidden lg:table-cell';
const columnClassName = 'bg-background border-border px-5 text-left font-normal lg:w-52 lg:px-6';
const headerPadding = 'pt-6 pb-4 lg:pt-8';
const rowPadding = 'py-3 lg:py-2';
const lastRowPadding = 'pt-3 pb-6 lg:pt-2 lg:pb-8';
const titleClassName = 'text-base leading-tight font-medium wrap-break-word lg:text-2xl';

const CellValue = ({ column, rowKey }: { column: ComparisonTableColumn; rowKey: string }) =>
	column.values ? (
		column.values[rowKey]
	) : (
		<span className="bg-border inline-block h-4 w-16 animate-pulse rounded-full align-middle motion-reduce:animate-none" />
	);

const ColumnHeader = ({ column }: { column: ComparedColumn }) => (
	<div className="flex flex-col items-start gap-3">
		{column.icon}
		<span className={cn(titleClassName, column.change && 'hidden lg:block')}>{column.title}</span>
		{column.change && (
			<button
				type="button"
				aria-label={column.change.label}
				aria-haspopup="dialog"
				onClick={column.change.onClick}
				className={cn(
					titleClassName,
					'focus-visible:ring-ring max-w-full cursor-pointer rounded-sm text-left underline underline-offset-4 outline-none focus-visible:ring-2 lg:hidden',
				)}
			>
				{column.title}
				<ChevronDown className="ml-1 inline size-4" aria-hidden="true" />
			</button>
		)}
	</div>
);

const AddCell = ({ rowSpan, children, mobile }: { rowSpan: number; children: ReactNode; mobile: boolean }) => (
	<td
		rowSpan={rowSpan}
		className={cn('bg-background border-border relative border-l', mobile ? 'lg:hidden' : cn(largeScreenCell, 'lg:w-48'))}
	>
		<div className="absolute inset-3 lg:inset-5">{children}</div>
	</td>
);

export const ComparisonTableAddButton = ({ children, ...props }: WithoutClassName<ComponentProps<'button'>>) => (
	<button
		type="button"
		className="border-border text-primary hover:bg-accent/50 focus-visible:ring-ring flex size-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed text-sm font-medium transition-colors outline-none focus-visible:ring-2"
		{...props}
	>
		<span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-full">
			<Plus className="size-4" aria-hidden="true" />
		</span>
		{children}
	</button>
);

export const ComparisonTable = ({
	caption,
	rows,
	baseColumn,
	comparedColumns,
	addSlot,
	mobileAddSlot,
	hint,
	mobileHint,
}: ComparisonTableProps) => {
	const showsMobileAddSlot = comparedColumns.length === 0 && !!mobileAddSlot;

	return (
		<div className="flex w-full flex-col items-center gap-3">
			<div className="border-border bg-accent shadow-card w-full overflow-hidden rounded-xl border lg:w-fit">
				{/* One table row per statistic keeps labels and values aligned when a title or label wraps */}
				<table className="text-primary w-full table-fixed border-separate border-spacing-0 text-sm lg:w-auto lg:text-base">
					<caption className="sr-only">{caption}</caption>
					<tbody>
						<tr className="align-top">
							<td className={cn(largeScreenCell, 'lg:w-56')} />
							<th scope="col" className={cn(columnClassName, headerPadding, 'lg:rounded-tl-xl lg:border-l')}>
								<ColumnHeader column={baseColumn} />
							</th>
							{comparedColumns.map((column, index) => (
								<th
									key={column.key}
									scope="col"
									className={cn(columnClassName, headerPadding, 'relative border-l', index > 0 && largeScreenCell)}
								>
									<ColumnHeader column={column} />
									{column.remove && (
										<div className="absolute top-3 right-3 hidden lg:block">
											<Button
												variant="ghost"
												size="icon-sm"
												aria-label={column.remove.label}
												onClick={column.remove.onClick}
											>
												<X aria-hidden="true" />
											</Button>
										</div>
									)}
								</th>
							))}
							{showsMobileAddSlot && (
								<AddCell mobile rowSpan={rows.length + 1}>
									{mobileAddSlot}
								</AddCell>
							)}
							{!!addSlot && (
								<AddCell mobile={false} rowSpan={rows.length + 1}>
									{addSlot}
								</AddCell>
							)}
						</tr>
						{rows.map((row, rowIndex) => {
							const isLastRow = rowIndex === rows.length - 1;
							const padding = isLastRow ? lastRowPadding : rowPadding;

							return (
								<tr key={row.key} className="align-bottom lg:align-top">
									<th scope="row" className={cn(largeScreenCell, padding, 'px-8 text-left font-bold')}>
										{row.label}
									</th>
									<td className={cn(columnClassName, padding, 'lg:border-l', isLastRow && 'lg:rounded-bl-xl')}>
										<span className="block font-bold lg:hidden">{row.label}</span>
										<CellValue column={baseColumn} rowKey={row.key} />
									</td>
									{comparedColumns.map((column, index) => (
										<td key={column.key} className={cn(columnClassName, padding, 'border-l', index > 0 && largeScreenCell)}>
											{/* The row header is hidden on small screens */}
											<span className="sr-only lg:hidden">{row.label}</span>
											<CellValue column={column} rowKey={row.key} />
										</td>
									))}
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
			{!!hint && <p className="text-muted-foreground hidden text-center text-xs lg:block">{hint}</p>}
			{!!mobileHint && <p className="text-muted-foreground text-center text-xs lg:hidden">{mobileHint}</p>}
		</div>
	);
};
