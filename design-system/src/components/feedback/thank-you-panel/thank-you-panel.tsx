import { Heart } from 'lucide-react';
import { type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../../cn';
import { type WithoutClassName } from '../../../without-class-name';

type ThankYouPanelProps = WithoutClassName<HTMLAttributes<HTMLDivElement>> & {
	message?: string;
	title: string;
	description: ReactNode;
	action: ReactNode;
	actionHint?: string;
	support: { prefix: string; email: string };
	/** `none` when the surrounding layout already sets the spacing, e.g. inside a dialog step. */
	padding?: 'wide' | 'compact' | 'none';
	align?: 'center' | 'start';
};

export const ThankYouPanel = ({
	message,
	title,
	description,
	action,
	actionHint,
	support,
	padding = 'wide',
	align = 'center',
	...props
}: ThankYouPanelProps) => (
	<div
		className={cn(
			'flex w-full flex-col gap-5',
			align === 'center' ? 'items-center' : 'items-stretch',
			padding === 'wide' && 'px-9 pt-6 pb-7',
			padding === 'compact' && 'py-4',
		)}
		{...props}
	>
		{message ? (
			<div className="flex items-center gap-2">
				<Heart className="text-foreground size-4 fill-current" strokeWidth={1.5} aria-hidden />
				<p className="text-foreground text-base leading-normal font-medium">{message}</p>
			</div>
		) : null}

		<div className={cn('flex w-full flex-col gap-2', align === 'center' && 'text-center')}>
			<p className="text-foreground text-2xl leading-normal font-medium">{title}</p>
			<p className="text-foreground text-base leading-normal">{description}</p>
		</div>

		<p className={cn('text-foreground text-sm leading-none', align === 'center' && 'text-center')}>
			{support.prefix}{' '}
			<a className="underline" href={`mailto:${support.email}`}>
				{support.email}
			</a>
		</p>

		<div className={cn('flex w-full flex-col gap-3', align === 'center' ? 'items-center' : 'items-stretch')}>
			{actionHint ? <p className="text-foreground text-sm">{actionHint}</p> : null}
			{action}
		</div>
	</div>
);
