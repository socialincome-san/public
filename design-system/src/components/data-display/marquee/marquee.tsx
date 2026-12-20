import type { PropsWithChildren } from 'react';
import { cn } from '../../../cn';

type Props = PropsWithChildren<{
	direction?: 'left' | 'right';
	speed?: 'slowest' | 'slow' | 'regular' | 'fast';
}>;

const animationClassMap = {
	left: 'animate-[marquee-left_45s_linear_infinite]',
	right: 'animate-[marquee-right_45s_linear_infinite]',
};

const speedClassMap = {
	slowest: '[animation-duration:80s]',
	slow: '[animation-duration:55s]',
	regular: '[animation-duration:45s]',
	fast: '[animation-duration:35s]',
};

// The negative margins with matching padding keep item shadows from being clipped. The rows of a stack then
// overlap, so only the moving track takes the pointer; `flow-root` keeps the margins from collapsing.
export const Marquee = ({ children, direction = 'left', speed = 'regular' }: Props) => (
	<div className="flow-root">
		<div className="group pointer-events-none -mx-4 -my-6 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] px-4 py-7">
			<div
				className={cn(
					'pointer-events-auto flex w-max will-change-transform group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused] motion-reduce:w-full motion-reduce:animate-none',
					animationClassMap[direction],
					speedClassMap[speed],
				)}
			>
				<div className="flex shrink-0 motion-reduce:w-full">{children}</div>

				<div className="flex shrink-0 motion-reduce:hidden" aria-hidden="true" inert>
					{children}
				</div>
			</div>
		</div>
	</div>
);
