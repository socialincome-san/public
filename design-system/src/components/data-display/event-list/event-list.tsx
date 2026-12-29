'use client';

import { LayoutGrid, List } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../../cn';
import { SegmentedToggle } from '../../actions/segmented-toggle/segmented-toggle';
import { EventCard, type EventCardEvent, type EventCardLabels } from '../event-card/event-card';

type View = 'cards' | 'list';

type Props = {
	heading?: string;
	/** In the order to show them. Without events nothing renders, the heading included. */
	events: EventCardEvent[];
	format?: 'wide' | 'poster';
	/** Lets visitors change from the cards to a compact list. The texts name the switch and its two options. */
	viewSwitch?: { label: string; cards: string; list: string };
	labels: EventCardLabels;
};

/** Events under a heading: wide cards below each other, or a grid of posters. */
export const EventList = ({ heading, events, format = 'poster', viewSwitch, labels }: Props) => {
	const [view, setView] = useState<View>('cards');

	if (events.length === 0) {
		return null;
	}

	return (
		<section className="flex flex-col gap-7">
			{heading || viewSwitch ? (
				<div className="flex flex-wrap items-center justify-between gap-4">
					{heading ? <h2 className="text-foreground text-4xl leading-tight font-medium">{heading}</h2> : null}
					{viewSwitch ? (
						<SegmentedToggle
							aria-label={viewSwitch.label}
							size="lg"
							value={view}
							onValueChange={(value) => setView(value === 'list' ? 'list' : 'cards')}
							options={[
								{ value: 'cards', label: viewSwitch.cards, icon: <LayoutGrid /> },
								{ value: 'list', label: viewSwitch.list, icon: <List /> },
							]}
						/>
					) : null}
				</div>
			) : null}
			{view === 'list' ? (
				<ul className="bg-card shadow-card animate-in fade-in-0 divide-border divide-y overflow-hidden rounded-3xl duration-300 motion-reduce:animate-none">
					{events.map((event) => (
						<li key={event.id}>
							<EventCard event={event} format="row" labels={labels} />
						</li>
					))}
				</ul>
			) : (
				<ul
					className={cn(
						'animate-in fade-in-0 grid duration-300 motion-reduce:animate-none',
						format === 'wide' ? 'gap-7' : 'grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6',
					)}
				>
					{events.map((event) => (
						<li key={event.id}>
							<EventCard event={event} format={format} labels={labels} />
						</li>
					))}
				</ul>
			)}
		</section>
	);
};
