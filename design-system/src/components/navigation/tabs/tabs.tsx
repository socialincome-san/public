'use client';

import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cva, type VariantProps } from 'class-variance-authority';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import * as React from 'react';
import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';

// Tabs are equally wide but never narrower than their label; a list that does not fit scrolls sideways
const tabsListVariants = cva(
	'text-muted-foreground h-10 max-w-full auto-cols-[minmax(max-content,1fr)] grid-flow-col items-center overflow-x-auto overscroll-x-contain p-[3px] motion-safe:scroll-smooth [scrollbar-width:none]',
	{
		variants: {
			fullWidth: {
				true: 'grid w-full',
				false: 'inline-grid w-fit',
			},
		},
		defaultVariants: {
			fullWidth: false,
		},
	},
);

const Tabs = (props: WithoutClassName<React.ComponentProps<typeof TabsPrimitive.Root>>) => {
	return <TabsPrimitive.Root data-slot="tabs" className="flex flex-col gap-2" {...props} />;
};

// Room next to a revealed tab, so the arrow does not cover it
const ARROW_ROOM = 44;

const revealTab = (list: HTMLElement, tab: HTMLElement, behavior: ScrollBehavior = 'auto') => {
	const start = tab.offsetLeft - ARROW_ROOM;
	const end = tab.offsetLeft + tab.offsetWidth + ARROW_ROOM;
	if (start < list.scrollLeft) {
		list.scrollTo({ left: start, behavior });
	} else if (end > list.scrollLeft + list.clientWidth) {
		list.scrollTo({ left: end - list.clientWidth, behavior });
	}
};

const useHiddenTabs = (listRef: React.RefObject<HTMLDivElement | null>) => {
	const [hiddenTabs, setHiddenTabs] = React.useState({ before: false, after: false });

	React.useEffect(() => {
		const list = listRef.current;
		if (!list) {
			return;
		}
		const update = () => {
			// A pixel of tolerance, as scroll positions are fractional on zoomed or dense screens
			const before = list.scrollLeft > 1;
			const after = list.scrollLeft + list.clientWidth < list.scrollWidth - 1;
			setHiddenTabs((previous) => (previous.before === before && previous.after === after ? previous : { before, after }));
		};
		const reveal = (event: Event) => {
			const tab = event.target instanceof Element ? event.target.closest('[role="tab"]') : null;
			if (tab instanceof HTMLElement) {
				revealTab(list, tab);
			}
		};
		// Also runs once on observe, so a list that opens on a later tab starts there
		const observer = new ResizeObserver(() => {
			const activeTab = list.querySelector('[role="tab"][data-state="active"]');
			if (activeTab instanceof HTMLElement) {
				revealTab(list, activeTab, 'instant');
			}
			update();
		});
		// The tabs too: a font that loads late changes their width, not that of the list
		[list, ...list.children].forEach((element) => observer.observe(element));
		list.addEventListener('scroll', update, { passive: true });
		// Safari does not focus a clicked button
		list.addEventListener('click', reveal);
		list.addEventListener('focusin', reveal);

		return () => {
			observer.disconnect();
			list.removeEventListener('scroll', update);
			list.removeEventListener('click', reveal);
			list.removeEventListener('focusin', reveal);
		};
	}, [listRef]);

	return hiddenTabs;
};

const scrollArrowVariants = cva(
	'from-muted via-muted pointer-events-none absolute inset-y-0 flex w-16 items-center to-transparent transition-opacity',
	{
		variants: {
			side: {
				before: 'left-0 justify-start bg-linear-to-r',
				after: 'right-0 justify-end bg-linear-to-l',
			},
			visible: {
				true: 'opacity-100',
				false: 'invisible opacity-0',
			},
		},
	},
);

type ScrollArrowProps = { side: 'before' | 'after'; visible: boolean; onClick: () => void };

// Only for touch and mouse: the arrow keys already move through the tabs, and screen readers list them all
const ScrollArrow = ({ side, visible, onClick }: ScrollArrowProps) => {
	const Icon = side === 'before' ? ChevronLeft : ChevronRight;

	return (
		<div aria-hidden className={scrollArrowVariants({ side, visible })}>
			<button
				type="button"
				tabIndex={-1}
				onClick={onClick}
				data-testid={`tabs-scroll-${side}`}
				className="text-foreground pointer-events-auto grid size-10 place-items-center"
			>
				<span className="bg-background grid size-7 place-items-center rounded-full border shadow-xs">
					<Icon className="size-4" />
				</span>
			</button>
		</div>
	);
};

const TabsList = ({
	fullWidth,
	...props
}: Omit<WithoutClassName<React.ComponentProps<typeof TabsPrimitive.List>>, 'ref'> &
	VariantProps<typeof tabsListVariants>) => {
	const listRef = React.useRef<HTMLDivElement>(null);
	const hiddenTabs = useHiddenTabs(listRef);

	const scrollPage = (direction: 1 | -1) => {
		const list = listRef.current;
		list?.scrollBy({ left: direction * list.clientWidth * 0.6 });
	};

	return (
		<div className={cn('bg-muted relative flex max-w-full overflow-hidden rounded-full', fullWidth ? 'w-full' : 'w-fit')}>
			<TabsPrimitive.List ref={listRef} data-slot="tabs-list" className={tabsListVariants({ fullWidth })} {...props} />
			<ScrollArrow side="before" visible={hiddenTabs.before} onClick={() => scrollPage(-1)} />
			<ScrollArrow side="after" visible={hiddenTabs.after} onClick={() => scrollPage(1)} />
		</div>
	);
};

const TabsTrigger = (props: WithoutClassName<React.ComponentProps<typeof TabsPrimitive.Trigger>>) => {
	return (
		<TabsPrimitive.Trigger
			data-slot="tabs-trigger"
			className="data-[state=active]:bg-background focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:outline-ring text-foreground inline-flex h-full flex-1 items-center justify-center gap-1.5 rounded-full border border-transparent px-3 py-1 text-sm font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:outline-1 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:shadow-xs [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
			{...props}
		/>
	);
};

// Inactive panels stay in the DOM when rendered with `forceMount`, so their state survives tab switches
const TabsContent = (props: WithoutClassName<React.ComponentProps<typeof TabsPrimitive.Content>>) => {
	return (
		<TabsPrimitive.Content
			data-slot="tabs-content"
			className="focus-visible:ring-ring/50 rounded-sm outline-none focus-visible:ring-[3px] data-[state=inactive]:hidden"
			{...props}
		/>
	);
};

export { Tabs, TabsContent, TabsList, TabsTrigger };
