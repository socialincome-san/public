import NextLink from 'next/link';
import { type CSSProperties } from 'react';
import { cn } from '../../../cn';
import { SdgBadge, type SdgGoal } from '../sdg-badge/sdg-badge';

// In percent of the wheel's width: where the badges' centers sit, and how wide each badge is
const RING_RADIUS = 40;
const BADGE_SIZE = 14;
// The badges follow each other around the ring
const ENTER_DELAY_MS = 150;
const ENTER_STAGGER_MS = 40;

type SdgWheelItem = {
	goal: SdgGoal;
	// Names the link, e.g. "Goal 1: No Poverty"
	label: string;
	href: string;
	// Filled when set, otherwise a ring in the goal's color
	active?: boolean;
};

type SdgWheelProps = {
	items: SdgWheelItem[];
	// Large in the middle, e.g. "13"
	value: string;
	// Below the value, e.g. "of 17 goals"
	caption: string;
	// Names the filled and the outlined goals below the wheel
	legend: { active: string; inactive: string };
};

// The first goal at the top, the others clockwise
const getPosition = (index: number, count: number): CSSProperties => {
	const radians = ((index / count) * 360 - 90) * (Math.PI / 180);

	return {
		left: `${50 + Math.cos(radians) * RING_RADIUS}%`,
		top: `${50 + Math.sin(radians) * RING_RADIUS}%`,
		width: `${BADGE_SIZE}%`,
		animationDelay: `${ENTER_DELAY_MS + index * ENTER_STAGGER_MS}ms`,
	};
};

// No wrapping: Chrome measures a label with a gap a pixel or two short and breaks its last word
const LegendItem = ({ active, label }: { active: boolean; label: string }) => (
	<li className="inline-flex items-center gap-1.5 whitespace-nowrap">
		<span
			aria-hidden="true"
			className={cn('size-3 shrink-0 rounded-full', active ? 'bg-primary-foreground' : 'border-primary-foreground border')}
		/>
		{label}
	</li>
);

/**
 * The Sustainable Development Goals as a ring of linked badges around a number, like the wheel of the goals. Made for
 * dark surfaces; it scales with its width.
 */
export const SdgWheel = ({ items, value, caption, legend }: SdgWheelProps) => (
	<div className="@container w-full">
		<div className="relative aspect-square w-full">
			<div
				aria-hidden="true"
				className="border-primary-foreground/15 animate-breathe absolute inset-[22%] rounded-full border motion-reduce:animate-none"
			/>
			<p className="absolute inset-[24%] flex flex-col items-center justify-center text-center">
				<span className="text-[24cqw] leading-none font-bold">{value}</span>
				<span className="text-primary-foreground/75 mt-[2cqw] text-[max(0.875rem,4cqw)] leading-tight">{caption}</span>
			</p>
			<ul>
				{items.map((item, index) => (
					<li
						key={item.goal}
						className="animate-disc-enter absolute aspect-square -translate-1/2 motion-reduce:animate-none"
						style={getPosition(index, items.length)}
					>
						<NextLink
							href={item.href}
							aria-label={item.label}
							title={item.label}
							className="focus-visible:ring-primary-foreground focus-visible:ring-offset-foreground block size-full rounded-full transition-transform duration-200 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden motion-safe:hover:scale-115 motion-safe:focus-visible:scale-115"
						>
							<SdgBadge goal={item.goal} size="fill" variant={item.active ? 'solid' : 'outline'} />
						</NextLink>
					</li>
				))}
			</ul>
		</div>
		<ul className="text-primary-foreground/75 mt-4 flex flex-wrap justify-center gap-x-4.5 gap-y-1 text-sm">
			<LegendItem active label={legend.active} />
			<LegendItem active={false} label={legend.inactive} />
		</ul>
	</div>
);
