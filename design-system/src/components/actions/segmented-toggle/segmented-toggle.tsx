import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { type ReactNode } from 'react';
import { cn } from '../../../cn';

type Option = {
	value: string;
	label: string;
	/** Shown before the label, e.g. a lucide icon. Decorative: the label names the option. */
	icon?: ReactNode;
};

type SegmentedToggleProps = {
	value: string;
	onValueChange: (value: string) => void;
	options: readonly Option[];
	/** `lg` is as high as a default button, for a toggle that stands alone next to a heading. */
	size?: 'default' | 'lg';
	'aria-label'?: string;
};

export const SegmentedToggle = ({
	value,
	onValueChange,
	options,
	size = 'default',
	'aria-label': ariaLabel,
}: SegmentedToggleProps) => {
	return (
		<ToggleGroupPrimitive.Root
			type="single"
			value={value}
			onValueChange={(v) => v && onValueChange(v)}
			aria-label={ariaLabel}
			className={cn('bg-muted inline-flex rounded-full p-[3px]', size === 'lg' ? 'h-11' : 'h-9')}
		>
			{options.map((opt) => (
				<ToggleGroupPrimitive.Item
					key={opt.value}
					value={opt.value}
					className={cn(
						'text-muted-foreground data-[state=on]:text-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors [&_svg]:size-4 [&_svg]:shrink-0',
						size === 'lg' ? 'px-4' : 'px-3.5',
						'data-[state=on]:bg-background focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-hidden data-[state=on]:shadow-xs',
					)}
				>
					{opt.icon ? <span aria-hidden="true">{opt.icon}</span> : null}
					{opt.label}
				</ToggleGroupPrimitive.Item>
			))}
		</ToggleGroupPrimitive.Root>
	);
};
