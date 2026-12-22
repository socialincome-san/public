// The oldest bar is this faint, the newest is solid, so the eye lands on now. Any fainter, and the bars fall below
// the contrast of 3:1 that WCAG asks of graphics, on a white card first.
const OLDEST_OPACITY = 0.55;
// The last bar starts to grow this long after the first
const SWEEP_MS = 700;

type TrendBarsProps = {
	/** One bar per value, oldest first */
	values: number[];
	/** Read by screen readers instead of the bars, such as "Commits per week in the last 12 months" */
	description: string;
	/** Below the first and the last bar, such as the months the values start and end in */
	startLabel?: string;
	endLabel?: string;
};

/** Bars in the text color of their parent, as wide as the parent and as tall as the room it gives them, at least `min-h-16`. */
export const TrendBars = ({ values, description, startLabel, endLabel }: TrendBarsProps) => {
	const max = Math.max(0, ...values);
	const lastIndex = Math.max(1, values.length - 1);

	return (
		<div role="img" aria-label={description} className="flex h-full min-h-16 flex-1 flex-col gap-2">
			<div className="relative min-h-0 flex-1">
				{/* Positioned, so the heights in percent resolve even when no parent has a fixed height */}
				<div className="absolute inset-0 flex items-end gap-px sm:gap-0.5 lg:gap-1">
					{values.map((value, index) => (
						<span
							key={index}
							// A week without anything keeps a stub, so the rhythm of the bars stays readable
							className="animate-grow-y min-h-1 flex-1 origin-bottom rounded-full bg-current motion-reduce:animate-none"
							style={{
								height: `${max > 0 ? (Math.max(0, value) / max) * 100 : 0}%`,
								opacity: OLDEST_OPACITY + (1 - OLDEST_OPACITY) * (index / lastIndex),
								animationDelay: `${Math.round((index / lastIndex) * SWEEP_MS)}ms`,
							}}
						/>
					))}
				</div>
			</div>
			{startLabel || endLabel ? (
				<div className="flex justify-between gap-4 text-xs opacity-70">
					<span>{startLabel}</span>
					<span>{endLabel}</span>
				</div>
			) : null}
		</div>
	);
};
