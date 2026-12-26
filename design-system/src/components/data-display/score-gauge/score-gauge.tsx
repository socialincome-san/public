import { cn } from '../../../cn';

const CENTER = 100;
const OUTER_RADIUS = 100;
const INNER_RADIUS = 78;
const CAP_RADIUS = (OUTER_RADIUS - INNER_RADIUS) / 2;
// Degrees left open between two segments
const GAP = 2.5;

const pointAt = (radius: number, degrees: number) => {
	const radians = (degrees * Math.PI) / 180;

	return `${(CENTER + radius * Math.cos(radians)).toFixed(2)} ${(CENTER - radius * Math.sin(radians)).toFixed(2)}`;
};

// A slice of the half ring, drawn from the left (180°) to the right (0°). The two ends of the ring are rounded.
const segmentPath = (from: number, to: number) => {
	const cap = `A ${CAP_RADIUS} ${CAP_RADIUS} 0 0 1`;

	return [
		`M ${pointAt(OUTER_RADIUS, from)}`,
		`A ${OUTER_RADIUS} ${OUTER_RADIUS} 0 0 1 ${pointAt(OUTER_RADIUS, to)}`,
		`${to === 0 ? cap : 'L'} ${pointAt(INNER_RADIUS, to)}`,
		`A ${INNER_RADIUS} ${INNER_RADIUS} 0 0 0 ${pointAt(INNER_RADIUS, from)}`,
		from === 180 ? `${cap} ${pointAt(OUTER_RADIUS, from)}` : '',
		'Z',
	].join(' ');
};

type ScoreGaugeProps = {
	/** How many segments are filled, counted from the left */
	value: number;
	/** The number of segments */
	max: number;
	/** Names the score, above it */
	label: string;
	/** Read by screen readers instead of the gauge, such as "3 of 4 conditions met" */
	description: string;
};

export const ScoreGauge = ({ value, max, label, description }: ScoreGaugeProps) => {
	const segments = Math.max(1, Math.round(max));
	const filled = Math.min(segments, Math.max(0, Math.round(value)));
	const sweep = (180 - GAP * (segments - 1)) / segments;

	return (
		<div role="img" aria-label={description} className="relative w-56">
			<svg viewBox={`0 0 200 ${CENTER + CAP_RADIUS}`} className="block w-full" aria-hidden>
				{Array.from({ length: segments }, (_, index) => {
					const from = index === 0 ? 180 : 180 - index * (sweep + GAP);

					return (
						<path
							key={index}
							d={segmentPath(from, index === segments - 1 ? 0 : from - sweep)}
							className={cn(index < filled ? 'fill-confirm/50' : 'fill-muted')}
						/>
					);
				})}
			</svg>
			<div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 text-center">
				<span className="text-foreground text-sm leading-tight font-medium">{label}</span>
				<span className="text-foreground text-3xl leading-none font-bold tabular-nums">
					{filled}/{segments}
				</span>
			</div>
		</div>
	);
};
