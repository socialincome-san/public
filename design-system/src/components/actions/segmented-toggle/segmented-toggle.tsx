import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group';
import { cn } from '../../../cn';

type Option = {
	value: string;
	label: string;
};

type SegmentedToggleProps = {
	value: string;
	onValueChange: (value: string) => void;
	options: readonly Option[];
	'aria-label'?: string;
};

export const SegmentedToggle = ({ value, onValueChange, options, 'aria-label': ariaLabel }: SegmentedToggleProps) => {
	return (
		<ToggleGroupPrimitive.Root
			type="single"
			value={value}
			onValueChange={(v) => v && onValueChange(v)}
			aria-label={ariaLabel}
			className="bg-muted inline-flex h-9 rounded-full p-[3px]"
		>
			{options.map((opt) => (
				<ToggleGroupPrimitive.Item
					key={opt.value}
					value={opt.value}
					className={cn(
						'text-muted-foreground data-[state=on]:text-foreground hover:text-foreground rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors',
						'data-[state=on]:bg-background focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-hidden data-[state=on]:shadow-xs',
					)}
				>
					{opt.label}
				</ToggleGroupPrimitive.Item>
			))}
		</ToggleGroupPrimitive.Root>
	);
};
