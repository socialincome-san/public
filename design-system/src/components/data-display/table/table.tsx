import { cva, type VariantProps } from 'class-variance-authority';
import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';

type TableProps = WithoutClassName<ComponentProps<'table'>> & {
	/** Read by the cells through the group/table data attribute */
	size?: 'sm' | 'default' | 'lg';
	stickyHeader?: boolean;
	/** fixed: column widths come from the header row, so content added later (such as an expanded row) cannot shift them */
	layout?: 'auto' | 'fixed';
	/** `card` sets the table on a white panel, for pages with a tinted background. Read by the cells like `size`. */
	surface?: 'none' | 'card';
	/** Note or source shown below the table */
	caption?: ReactNode;
	/** Names the table's own scroll container, which keyboard users tab to; a TableFrame carries its own label */
	scrollLabel?: string;
};

const Table = ({
	size = 'default',
	stickyHeader = false,
	layout = 'auto',
	surface = 'none',
	caption,
	scrollLabel,
	...props
}: TableProps) => {
	const table = (
		// A sticky header sticks to its nearest scroll container, so the wrapper must not be one: with overflow-x set,
		// overflow-y can no longer stay visible or clip. The TableFrame or the page scrolls instead.
		// A table that scrolls itself is focusable, so keyboard users can scroll it sideways without a frame around it.
		// The focus indicator is an inset outline rather than a ring: a ring is painted under the cells, so a header
		// or selected-row background hides the part of it that crosses them, while an outline is painted last and
		// stays inside the wrapper that a clipping parent cuts off.
		<div
			role={!stickyHeader && scrollLabel ? 'region' : undefined}
			aria-label={!stickyHeader ? scrollLabel : undefined}
			tabIndex={!stickyHeader ? 0 : undefined}
			className={cn(
				'relative w-full',
				!stickyHeader && 'overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
				surface === 'card' && 'bg-card shadow-card rounded-xl border',
			)}
		>
			<table
				data-size={size}
				data-surface={surface}
				className={cn(
					'group/table w-full caption-bottom border-separate border-spacing-0 text-sm',
					layout === 'fixed' && 'table-fixed',
				)}
				{...props}
			/>
		</div>
	);

	if (!caption) {
		return table;
	}

	return (
		<figure className="w-full">
			{table}
			<figcaption className="text-muted-foreground mt-3 text-sm">{caption}</figcaption>
		</figure>
	);
};

type TableFrameProps = {
	children: ReactNode;
	/** Names the scrollable region that keyboard users tab to */
	label: string;
	/** sm: a tall table scrolls inside the frame, e.g. in a dialog; none: the frame grows with the table */
	maxHeight?: 'none' | 'sm';
};

/** A card-like panel around a table; wide tables scroll sideways inside it, and it is the scroll container a sticky header sticks to */
const TableFrame = ({ children, label, maxHeight = 'none' }: TableFrameProps) => (
	// Focusable, so keyboard users can scroll it
	<div
		role="region"
		aria-label={label}
		tabIndex={0}
		className={cn(
			'bg-card focus-visible:ring-ring overflow-x-auto rounded-xl border focus-visible:ring-2 focus-visible:outline-none',
			maxHeight === 'sm' && 'max-h-96 overflow-y-auto',
		)}
	>
		{children}
	</div>
);

// The table sets the default size, so header and body can each step up on their own
const sectionTextSizes = {
	default: '',
	lg: 'text-base',
};

const tableHeaderVariants = cva('', {
	variants: {
		variant: {
			default: 'bg-muted',
			// CMS tables: a rule under the header instead of a fill, which only the card surface keeps
			content: 'group-data-[surface=card]/table:bg-muted [&>tr>*]:border-current/30',
		},
		sticky: {
			true: 'sticky top-0 z-10',
			false: '',
		},
		textSize: sectionTextSizes,
	},
	defaultVariants: {
		variant: 'default',
		sticky: false,
		textSize: 'default',
	},
});

const TableHeader = ({
	sticky,
	variant,
	textSize,
	...props
}: WithoutClassName<ComponentProps<'thead'>> & VariantProps<typeof tableHeaderVariants>) => (
	<thead className={tableHeaderVariants({ variant, sticky, textSize })} {...props} />
);

const TableBody = ({
	textSize = 'default',
	...props
}: WithoutClassName<ComponentProps<'tbody'>> & { textSize?: keyof typeof sectionTextSizes }) => (
	<tbody className={cn('[&>tr:last-child>*]:border-b-0', sectionTextSizes[textSize])} {...props} />
);

// Rows with an onClick handler get hover styles
const TableRow = (props: WithoutClassName<ComponentProps<'tr'>>) => (
	<tr
		className={
			props.onClick
				? 'group/row hover:bg-muted/60 data-[state=selected]:bg-muted cursor-pointer transition-colors'
				: 'group/row data-[state=selected]:bg-muted'
		}
		{...props}
	/>
);

const cellVariants = cva('border-b align-middle group-data-[surface=card]/table:px-4', {
	variants: {
		width: {
			auto: '',
			fit: 'w-px whitespace-nowrap',
			// For a radio, checkbox or icon button; `fit` would collapse to 1px in a fixed layout
			control: 'w-14',
		},
		verticalAlign: {
			middle: '',
			top: 'align-top',
		},
	},
	defaultVariants: {
		width: 'auto',
		verticalAlign: 'middle',
	},
});

type CellVariantProps = VariantProps<typeof cellVariants>;

const tableHeadVariants = cva('px-2 text-left', {
	variants: {
		variant: {
			default: 'text-muted-foreground h-10 font-medium whitespace-nowrap group-data-[size=sm]/table:h-9',
			// CMS tables: headers wrap and read like body text, in the color of the text around the table
			content: 'py-2 font-bold group-data-[surface=card]/table:py-3',
			// Row labels in CMS tables: lighter than the column headers above them
			contentRow: 'py-2 font-medium group-data-[surface=card]/table:py-3',
		},
	},
	defaultVariants: {
		variant: 'default',
	},
});

const TableHead = ({
	width,
	verticalAlign,
	variant,
	...props
}: WithoutClassName<ComponentProps<'th'>> & CellVariantProps & VariantProps<typeof tableHeadVariants>) => (
	<th className={`${cellVariants({ width, verticalAlign })} ${tableHeadVariants({ variant })}`} {...props} />
);

const TableCell = ({ width, verticalAlign, ...props }: WithoutClassName<ComponentProps<'td'>> & CellVariantProps) => (
	<td
		className={`${cellVariants({ width, verticalAlign })} p-2 group-data-[size=lg]/table:h-16 group-data-[size=sm]/table:py-1.5 group-data-[surface=card]/table:py-3`}
		{...props}
	/>
);

export { Table, TableBody, TableCell, TableFrame, TableHead, TableHeader, TableRow };
