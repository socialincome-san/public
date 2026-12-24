import type { PropsWithChildren } from 'react';
import { cn } from '../../../cn';

type Props = PropsWithChildren<{
	direction?: 'left' | 'right';
	speed?: 'slowest' | 'slow' | 'regular' | 'fast';
	// For rows of buttons: the copy that closes the loop takes clicks too. It stays hidden from screen readers,
	// so every control in the row has to be out of the tab order (`tabIndex={-1}`)
	interactive?: boolean;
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
// Interactive rows are clipped, because a hidden overflow can be scrolled: a click or find-in-page would shift the
// row for good. Other rows may hold links in the tab order: keyboard focus takes them back to their start, from
// where the browser can scroll every link into view.
export const Marquee = ({ children, direction = 'left', speed = 'regular', interactive = false }: Props) => (
	<div className="flow-root">
		<div
			className={cn(
				'group pointer-events-none -mx-4 -my-6 [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)] px-4 py-7',
				interactive ? 'overflow-clip' : 'overflow-hidden',
			)}
		>
			<div
				className={cn(
					'pointer-events-auto flex w-max will-change-transform group-hover:[animation-play-state:paused] motion-reduce:w-full motion-reduce:animate-none',
					animationClassMap[direction],
					speedClassMap[speed],
					!interactive && 'group-has-[:focus-visible]:animate-none',
				)}
			>
				<div className="flex shrink-0 motion-reduce:w-full">{children}</div>

				<div className="flex shrink-0 motion-reduce:hidden" aria-hidden="true" inert={!interactive}>
					{children}
				</div>
			</div>
		</div>
	</div>
);
