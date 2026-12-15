'use client';

import { cva } from 'class-variance-authority';
import { ChevronDownIcon, PlusIcon } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { cn } from '../../../cn';
import { Button } from '../../actions/button/button';
import { Badge } from '../badge/badge';

type NoteListEntry = {
	id: string;
	author: string;
	/** Already formatted, e.g. "3 days ago" */
	date: string;
	/** The exact date and time, shown when the date is clicked */
	dateDetail?: string;
	text?: string;
	/** What the note did or the state of the entry, e.g. "Resolved" */
	label?: string;
	labelVariant?: 'default' | 'secondary' | 'verified' | 'destructive';
};

type NoteListItem = NoteListEntry & {
	/** Heads the card, e.g. what a thread of notes is about; its label is shown on the right */
	title?: string;
	/** Notes that belong to this entry, shown indented below it, newest first */
	replies?: NoteListEntry[];
	/** Starts closed to its title and date; clicking the title opens it. Needs `title` */
	collapsible?: boolean;
	/** Shows the text larger, e.g. for the entry that needs attention now */
	highlighted?: boolean;
	/** A button at the bottom of the card, e.g. to open a form for a reply */
	action?: { label: string; onClick: () => void };
	/** Shown on a tinted strip at the bottom of the card in place of the action, e.g. the reply form */
	footer?: ReactNode;
};

type NoteListProps = {
	items: NoteListItem[];
	ariaLabel: string;
	emptyMessage: string;
};

const cardVariants = cva('border-border bg-background flex flex-col overflow-hidden rounded-xl border', {
	variants: {
		highlighted: {
			true: 'shadow-card',
		},
	},
});

const textVariants = cva('text-foreground wrap-anywhere whitespace-pre-line', {
	variants: {
		highlighted: {
			true: 'text-base leading-relaxed',
			false: 'text-sm',
		},
	},
	defaultVariants: {
		highlighted: false,
	},
});

const EntryLabel = ({ label, labelVariant }: Pick<NoteListEntry, 'label' | 'labelVariant'>) =>
	label ? (
		<Badge variant={labelVariant ?? 'default'} size="sm">
			{label}
		</Badge>
	) : null;

const EntryDate = ({ date, dateDetail }: Pick<NoteListEntry, 'date' | 'dateDetail'>) => {
	const [showDetail, setShowDetail] = useState(false);

	return dateDetail ? (
		<button
			type="button"
			className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 rounded-sm underline-offset-2 hover:underline focus-visible:ring-[3px] focus-visible:outline-none"
			aria-pressed={showDetail}
			onClick={() => setShowDetail((previous) => !previous)}
		>
			{showDetail ? dateDetail : date}
		</button>
	) : (
		<span className="text-muted-foreground">{date}</span>
	);
};

const EntryMeta = ({
	author,
	date,
	dateDetail,
	label,
	labelVariant,
}: Pick<NoteListEntry, 'author' | 'date' | 'dateDetail' | 'label' | 'labelVariant'>) => (
	<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
		<span className="text-foreground font-medium">{author}</span>
		<EntryDate date={date} dateDetail={dateDetail} />
		<EntryLabel label={label} labelVariant={labelVariant} />
	</div>
);

const NoteCard = ({ item }: { item: NoteListItem }) => {
	const { title, replies, collapsible, highlighted, action, footer, label, labelVariant, text, ...meta } = item;
	const [open, setOpen] = useState(!collapsible);
	const contentId = useId();
	const isOpen = !title || !collapsible || open;

	const heading = title ? (
		<>
			<span className="text-foreground text-sm font-semibold">{title}</span>
			<span className="flex shrink-0 items-center gap-2">
				<EntryLabel label={label} labelVariant={labelVariant} />
				{collapsible ? (
					<ChevronDownIcon
						className={cn(
							'text-muted-foreground size-4 transition-transform motion-reduce:transition-none',
							isOpen && 'rotate-180',
						)}
						aria-hidden
					/>
				) : null}
			</span>
		</>
	) : null;

	return (
		<article className={cardVariants({ highlighted })}>
			<div className="flex flex-col gap-2 p-4">
				{heading && collapsible ? (
					<button
						type="button"
						className="focus-visible:ring-ring/50 -m-1 flex items-start justify-between gap-3 rounded-md p-1 text-left focus-visible:ring-[3px] focus-visible:outline-none"
						aria-expanded={isOpen}
						aria-controls={contentId}
						onClick={() => setOpen((previous) => !previous)}
					>
						{heading}
					</button>
				) : heading ? (
					<div className="flex items-start justify-between gap-3">{heading}</div>
				) : null}
				<EntryMeta {...meta} label={title ? undefined : label} labelVariant={labelVariant} />
				{isOpen ? (
					<div id={contentId} className="flex flex-col gap-3">
						{text ? <p className={textVariants({ highlighted })}>{text}</p> : null}
						{replies && replies.length > 0 ? (
							<ol className="border-border ml-1 flex flex-col gap-3 border-l-2 pl-4">
								{replies.map(({ id, text: replyText, ...reply }) => (
									<li key={id} className="flex flex-col gap-1">
										<EntryMeta {...reply} />
										{replyText ? <p className={textVariants()}>{replyText}</p> : null}
									</li>
								))}
							</ol>
						) : null}
						{action && !footer ? (
							<div>
								<Button variant="ghost" size="sm" onClick={action.onClick}>
									<PlusIcon aria-hidden />
									{action.label}
								</Button>
							</div>
						) : null}
					</div>
				) : null}
			</div>
			{isOpen && footer ? <div className="bg-muted px-4 pt-5 pb-4">{footer}</div> : null}
		</article>
	);
};

/**
 * Notes people left on a record, newest first, each on a card. A card with a title heads a thread of notes that
 * belong to it, can collapse to its title, and can end in an action or further content, e.g. a form to add a note.
 */
export const NoteList = ({ items, ariaLabel, emptyMessage }: NoteListProps) =>
	items.length === 0 ? (
		<p className="text-muted-foreground text-sm">{emptyMessage}</p>
	) : (
		<ol aria-label={ariaLabel} className="flex flex-col gap-3">
			{items.map((item) => (
				<li key={item.id}>
					<NoteCard item={item} />
				</li>
			))}
		</ol>
	);
