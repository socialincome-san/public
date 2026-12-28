import { cn } from '../../../cn';

type SILogoProps = {
	width?: number;
	height?: number;
};

export const SILogo = ({ width = 64, height = 37 }: SILogoProps) => (
	<svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} fill="none">
		<path
			fill="currentColor"
			d="M64.318 0h-7.615v36.09h7.615zm-19.52.754L28.907 33.463l6.901 3.088 15.89-32.708zM28.803 7.808 0 31.006l4.895 5.599 28.803-23.199z"
		/>
	</svg>
);

type SocialIncomeLogoProps = {
	width?: number;
	height?: number;
	decorative?: boolean;
	/** Plays the intro once: the wordmark starts as plain "Social Income", then its l tips over into the slashes. */
	animated?: boolean;
};

// The wordmark in the four parts its intro moves
const wordmark = {
	socia:
		'm8.393 6.766-2.23-.642c-2-.577-2.524-.962-2.524-1.892 0-1.026 1.016-1.763 2.393-1.763 1.672 0 2.688 1.154 2.688 2.661h3.344C11.966 1.988 9.77 0 6.262 0 2.754 0 .295 1.828.295 4.553c0 1.988 1.279 3.56 3.54 4.2l2.59.738c2.033.577 2.722 1.09 2.722 2.116 0 1.155-1.05 1.892-2.656 1.892-1.869 0-3.082-1.186-3.082-3.014H0C0 13.884 2.524 16 6.426 16c3.639 0 6.065-1.988 6.065-4.938 0-2.18-1.345-3.495-4.098-4.296ZM19.572 4.457c-3.475 0-5.672 2.276-5.672 5.772 0 3.494 2.197 5.771 5.672 5.771 3.475 0 5.704-2.277 5.704-5.771-.033-3.463-2.23-5.772-5.704-5.772Zm0 9.266c-1.64 0-2.492-1.346-2.492-3.495 0-2.18.853-3.495 2.492-3.495s2.524 1.283 2.524 3.496c-.033 2.148-.885 3.494-2.524 3.494ZM32.03 13.723c-1.378 0-2.263-1.475-2.263-3.559s.853-3.463 2.262-3.463c1.115 0 1.803.738 1.935 2.02h3.147c-.033-2.533-1.902-4.264-5.082-4.264-3.278 0-5.409 2.276-5.409 5.772 0 3.462 2.131 5.771 5.41 5.771 3.015 0 5.08-1.764 5.08-4.297h-3.18c-.032 1.219-.753 2.02-1.9 2.02ZM42.127.32h-3.049v2.886h3.049V.32ZM42.127 4.777h-3.049v10.934h3.049V4.777ZM54.453 9.395c0-2.02-.164-2.95-1.049-3.784-.852-.801-2.032-1.154-3.672-1.154-3.081 0-5.08 1.282-5.212 3.655h3.147c.066-.962.754-1.603 2.033-1.603 1.114 0 1.803.61 1.803 1.7v.545c-3.41.352-7.41.64-7.41 3.88 0 2.148 1.607 3.206 4.066 3.206 1.836 0 2.787-.578 3.704-1.604.033.417.066.866.164 1.38h2.754c-.23-.899-.295-2.245-.295-3.784V9.395h-.033Zm-2.95 1.667c0 1.956-.918 2.822-2.525 2.822-.983 0-1.704-.45-1.704-1.283 0-1.603 2.065-1.635 4.229-1.892v.353Z',
	income:
		'M83.5.32h-3.18V15.68h3.18V.32ZM92.744 4.585c-1.41 0-2.72.61-3.54 1.635V4.778H86.35V15.71h3.05v-5.418c0-2.533.786-3.463 2.196-3.463 1.508 0 1.803 1.218 1.803 2.821v6.06h3.049V9.62c.032-2.821-.525-5.034-3.705-5.034ZM103.76 13.724c-1.377 0-2.262-1.475-2.262-3.56 0-2.084.852-3.462 2.262-3.462 1.114 0 1.803.737 1.934 2.02h3.147c-.033-2.534-1.901-4.265-5.081-4.265-3.278 0-5.41 2.277-5.41 5.772 0 3.463 2.132 5.771 5.41 5.771 3.016 0 5.081-1.763 5.081-4.296h-3.18c-.033 1.218-.754 2.02-1.901 2.02ZM115.824 4.457c-3.475 0-5.672 2.276-5.672 5.772 0 3.494 2.197 5.771 5.672 5.771 3.475 0 5.704-2.277 5.704-5.771 0-3.463-2.197-5.772-5.704-5.772Zm0 9.266c-1.64 0-2.492-1.346-2.492-3.495 0-2.18.852-3.495 2.492-3.495 1.639 0 2.524 1.283 2.524 3.496 0 2.148-.885 3.494-2.524 3.494ZM136.674 4.585c-1.606 0-2.95.48-3.704 1.7-.656-1.251-1.639-1.7-3.213-1.7-1.475 0-2.819.641-3.508 1.7l.033-1.54h-2.688V15.68h3.049v-5.355c0-2.404.655-3.495 2.131-3.495 1.114 0 1.671.802 1.671 2.213v6.67h3.049v-5.388c0-2.404.689-3.495 2.131-3.495 1.148 0 1.639.802 1.639 2.213v6.67h3.049v-6.67c-.033-2.694-.787-4.457-3.639-4.457ZM153 10.421c0-3.655-1.803-5.964-5.246-5.964-3.409 0-5.54 2.405-5.54 5.675 0 3.56 1.869 5.836 5.573 5.836 2.852 0 4.491-1.186 5.147-3.56h-3.213c-.328.867-.918 1.444-1.967 1.444-1.803 0-2.458-1.219-2.458-2.822h7.638c.066-.288.066-.513.066-.609Zm-7.803-1.41c.066-1.572 1.148-2.47 2.393-2.47 1.246 0 2.262.898 2.328 2.47h-4.721Z',
	firstSlash: 'M68.668 3.644 56.64 13.517l2.044 2.382 12.028-9.873-2.044-2.382Z',
	secondSlash: 'M75.347.64l-6.636 13.92 2.882 1.315 6.636-13.92L75.347.641Z',
};

// A tilted slash reaches far beyond the wordmark, so the layers leave the pointer to the box around them
const wordmarkLayer = 'pointer-events-none absolute inset-0 size-full motion-reduce:animate-none';

export const SocialIncomeLogo = ({
	width = 153,
	height = 16,
	decorative = false,
	animated = false,
}: SocialIncomeLogoProps) => {
	if (!animated) {
		return (
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width={width}
				height={height}
				viewBox="0 0 153 16"
				fill="none"
				aria-hidden={decorative ? true : undefined}
			>
				<path fill="currentColor" d={wordmark.socia + wordmark.income + wordmark.secondSlash + wordmark.firstSlash} />
			</svg>
		);
	}

	const scale = Math.min(width / 153, height / 16);

	// Each part is a layer of its own and only its transform and opacity change, so the browser animates it off the
	// main thread: parts inside one SVG would stand still while the page runs its scripts. Shifts and origins are
	// percentages of the wordmark; a slash turns around its lowest corner.
	return (
		<span className="grid place-items-center" style={{ width, height }} aria-hidden={decorative ? true : undefined}>
			<span className="relative" style={{ width: 153 * scale, height: 16 * scale }}>
				<svg
					viewBox="0 0 153 16"
					fill="currentColor"
					className={cn(wordmarkLayer, 'animate-logo-spread [--logo-shift:3.785%]')}
				>
					<path d={wordmark.socia} />
				</svg>
				<span className={cn(wordmarkLayer, 'animate-logo-spread [--logo-shift:4.83%]')}>
					<svg
						viewBox="0 0 153 16"
						fill="currentColor"
						className={cn(wordmarkLayer, 'animate-logo-first-slash origin-[38.356%_99.369%] [--logo-tilt:-50deg]')}
					>
						<path d={wordmark.firstSlash} />
					</svg>
				</span>
				<svg
					viewBox="0 0 153 16"
					fill="currentColor"
					className={cn(wordmarkLayer, 'animate-logo-second-slash origin-[46.793%_99.219%] [--logo-tilt:-25deg]')}
				>
					<path d={wordmark.secondSlash} />
				</svg>
				<svg
					viewBox="0 0 153 16"
					fill="currentColor"
					className={cn(wordmarkLayer, 'animate-logo-spread [--logo-shift:-4.133%]')}
				>
					<path d={wordmark.income} />
				</svg>
			</span>
		</span>
	);
};

type AnimatedSILogoIconProps = {
	width?: number;
	height?: number;
};

export const AnimatedSILogoIcon = ({ width = 64, height = 37 }: AnimatedSILogoIconProps) => {
	return (
		<>
			<style>{`
				@keyframes si-fall {
					0%, 45%, 100% { transform: translateY(0); opacity: 1; }
					20% { transform: translateY(6px); opacity: 0.75; }
				}
				.si-fall-1 { animation: si-fall 1.25s ease-in-out infinite; transform-origin: center; }
				.si-fall-2 { animation: si-fall 1.25s ease-in-out infinite 0.15s; transform-origin: center; }
				.si-fall-3 { animation: si-fall 1.25s ease-in-out infinite 0.3s; transform-origin: center; }
			`}</style>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width={width}
				height={height}
				viewBox="0 -2 65 43"
				fill="none"
				style={{ overflow: 'visible' }}
				aria-label="Social Income loading logo"
			>
				<path className="si-fall-3" fill="currentColor" d="M64.318 0h-7.615v36.09h7.615z" />
				<path className="si-fall-2" fill="currentColor" d="M44.798.754 28.907 33.463l6.901 3.088 15.89-32.708z" />
				<path className="si-fall-1" fill="currentColor" d="M28.803 7.808 0 31.006l4.895 5.599 28.803-23.199z" />
			</svg>
		</>
	);
};
