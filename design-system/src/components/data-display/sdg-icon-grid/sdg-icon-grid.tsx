import { SdgBadge, type SdgGoal } from '../sdg-badge/sdg-badge';

// In container width, so the gaps shrink with the grid
const GAP = '3cqw';
const MAX_TILE_SIZE = '10rem';
const IMAGE_SIZES = '(min-width: 64rem) 10rem, 25vw';
// The tiles rise in one after another
const ENTER_DELAY_MS = 150;
const ENTER_STAGGER_MS = 40;

type SdgIconGridItem = {
	goal: SdgGoal;
	// Names the goal, e.g. "SDG 1: No Poverty"
	label: string;
	// Without a link the tile is greyed out, e.g. for a goal no work is linked to
	href?: string;
	// The goal's official square icon
	imageSrc: string;
};

type SdgIconGridProps = {
	items: SdgIconGridItem[];
};

// About twice as many columns as rows, like the poster of all 17 goals (6 × 3)
const getColumns = (count: number) => Math.max(1, Math.ceil(count / Math.ceil(Math.sqrt(count / 2))));

/**
 * The official icons of Sustainable Development Goals as a grid of rounded tiles of at most 10rem, linked or greyed out.
 * The last row is centered. Made for dark surfaces; it scales with its width.
 */
export const SdgIconGrid = ({ items }: SdgIconGridProps) => {
	const columns = getColumns(items.length);

	return (
		<div className="@container w-full">
			<ul
				className="mx-auto flex flex-wrap justify-center"
				style={{ gap: GAP, maxWidth: `calc(${columns} * ${MAX_TILE_SIZE} + ${columns - 1} * ${GAP})` }}
			>
				{items.map((item, index) => (
					<li
						key={item.goal}
						className="animate-rise-in motion-reduce:animate-none"
						style={{
							width: `calc((100% - ${columns - 1} * ${GAP}) / ${columns})`,
							animationDelay: `${ENTER_DELAY_MS + index * ENTER_STAGGER_MS}ms`,
						}}
					>
						{item.href ? (
							<SdgBadge
								goal={item.goal}
								size="fill"
								surface="dark"
								image={{ src: item.imageSrc, sizes: IMAGE_SIZES }}
								label={item.label}
								href={item.href}
							/>
						) : (
							// Not on the li: its entrance animation ends at full opacity
							<div className="opacity-30 grayscale">
								<SdgBadge
									goal={item.goal}
									size="fill"
									surface="dark"
									image={{ src: item.imageSrc, sizes: IMAGE_SIZES }}
									label={item.label}
								/>
							</div>
						)}
					</li>
				))}
			</ul>
		</div>
	);
};
