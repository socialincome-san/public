'use client';

import * as AccordionPrimitive from '@radix-ui/react-accordion';
import { ArrowDown, ArrowRight } from 'lucide-react';
import NextLink from 'next/link';
import { useId, type ReactNode } from 'react';
import { Button } from '../../actions/button/button';
import { AvatarStack, type AvatarStackPerson } from '../avatar-stack/avatar-stack';
import { Badge } from '../badge/badge';

type SeriesCardItem = {
	id: string;
	title: string;
	description?: string;
	byline?: { people: AvatarStackPerson[]; label: string };
	// Without a link the item is announced as upcoming and can't be opened
	href?: string;
};

type SeriesCardProps = {
	label: string;
	title: ReactNode;
	description?: string;
	items: SeriesCardItem[];
	introduction?: { label: string; href: string };
	// Next to the introduction, e.g. "2 of 5 published"
	progressLabel?: string;
	linkLabel: string;
	upcomingLabel: string;
};

const formatPosition = (index: number) => String(index + 1).padStart(2, '0');

const UpcomingItem = ({ position, title, label }: { position: string; title: string; label: string }) => (
	<li className="border-primary-foreground/20 bg-primary/40 flex items-center gap-4 rounded-3xl border px-5 py-4">
		<span aria-hidden="true" className="w-8 shrink-0 text-2xl font-light tabular-nums">
			{position}
		</span>
		<span className="min-w-0 flex-1">{title}</span>
		<span className="shrink-0 text-sm">{label}</span>
	</li>
);

type AvailableItemProps = {
	item: SeriesCardItem & { href: string };
	position: string;
	linkLabel: string;
};

const AvailableItem = ({ item, position, linkLabel }: AvailableItemProps) => {
	const id = useId();
	const titleId = `${id}-title`;
	const linkId = `${id}-link`;

	return (
		<AccordionPrimitive.Item value={item.id} asChild>
			<li className="border-primary-foreground/50 bg-primary/35 data-[state=closed]:hover:bg-primary/55 data-[state=open]:bg-card data-[state=open]:text-card-foreground data-[state=open]:shadow-raised rounded-3xl border transition-colors data-[state=open]:border-transparent data-[state=open]:scheme-light motion-reduce:transition-none">
				<AccordionPrimitive.Header>
					<AccordionPrimitive.Trigger className="group focus-visible:ring-ring flex w-full cursor-pointer items-center gap-4 rounded-3xl px-5 py-4 text-left focus-visible:ring-2 focus-visible:outline-hidden data-[state=open]:cursor-default data-[state=open]:pb-2">
						<span aria-hidden="true" className="w-8 shrink-0 text-2xl font-light tabular-nums">
							{position}
						</span>
						<span id={titleId} className="min-w-0 flex-1 text-lg leading-snug font-medium">
							{item.title}
						</span>
						<ArrowDown aria-hidden="true" className="size-4 shrink-0 group-data-[state=open]:hidden" />
					</AccordionPrimitive.Trigger>
				</AccordionPrimitive.Header>
				<AccordionPrimitive.Content className="data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down overflow-hidden motion-reduce:animate-none">
					{/* Lines up with the title: the padding of the row, the number and the gap after it */}
					<div className="flex flex-col items-start gap-4 pr-5 pb-5 pl-17">
						{item.description ? <p className="text-muted-foreground">{item.description}</p> : null}
						{item.byline ? (
							<div className="flex items-center gap-2 text-sm">
								<AvatarStack people={item.byline.people} size="default" />
								{item.byline.label}
							</div>
						) : null}
						<Button size="sm" asChild>
							<NextLink id={linkId} href={item.href} aria-labelledby={`${linkId} ${titleId}`}>
								{linkLabel}
								<ArrowRight aria-hidden="true" />
							</NextLink>
						</Button>
					</div>
				</AccordionPrimitive.Content>
			</li>
		</AccordionPrimitive.Item>
	);
};

const isAvailable = (item: SeriesCardItem): item is SeriesCardItem & { href: string } => item.href !== undefined;

/** Presents a numbered series: what it is about on one side, its parts on the other, one of them open at a time. */
export const SeriesCard = ({
	label,
	title,
	description,
	items,
	introduction,
	progressLabel,
	linkLabel,
	upcomingLabel,
}: SeriesCardProps) => (
	<section className="@container">
		{/* The gradient ends outside the card: its lightest part would leave the white text too little contrast */}
		<div className="text-primary-foreground grid gap-8 rounded-3xl bg-linear-135 from-[hsl(var(--gradient-button-from))] via-[hsl(var(--gradient-card-from))] via-75% to-[hsl(var(--gradient-card-to))] to-140% p-5 scheme-dark @2xl:p-8 @4xl:grid-cols-2 @4xl:gap-10 @4xl:p-10">
			<div className="flex flex-col items-start justify-between gap-8">
				<div className="flex flex-col items-start gap-5">
					<Badge variant="frosted" size="lg">
						{label}
					</Badge>
					<h2 className="text-3xl leading-tight font-medium text-balance @2xl:text-4xl [&_strong]:font-bold">{title}</h2>
					{description ? <p className="max-w-prose text-lg whitespace-pre-line">{description}</p> : null}
				</div>
				{introduction || progressLabel ? (
					<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
						{introduction ? (
							<Button variant="outline-inverse" asChild>
								<NextLink href={introduction.href}>{introduction.label}</NextLink>
							</Button>
						) : null}
						{progressLabel ? <p className="text-sm">{progressLabel}</p> : null}
					</div>
				) : null}
			</div>

			<AccordionPrimitive.Root type="single" defaultValue={items.find(isAvailable)?.id} asChild>
				<ol className="flex flex-col gap-2.5">
					{items.map((item, index) =>
						isAvailable(item) ? (
							<AvailableItem key={item.id} item={item} position={formatPosition(index)} linkLabel={linkLabel} />
						) : (
							<UpcomingItem key={item.id} position={formatPosition(index)} title={item.title} label={upcomingLabel} />
						),
					)}
				</ol>
			</AccordionPrimitive.Root>
		</div>
	</section>
);
