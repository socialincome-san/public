'use client';

import { Check, ChevronsUpDown } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { cn } from '../../../cn';
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
} from '../../overlays/command/command';
import { Popover, PopoverContent, PopoverTrigger } from '../../overlays/popover/popover';
import { selectTriggerVariants } from '../select/select';

type ComboboxOption = {
	id: string;
	label: string;
	icon?: ReactNode;
	// Muted text right of the label, also matched by the search
	hint?: string;
};

export const Combobox = ({
	options = [],
	pinnedOptions = [],
	value,
	onChange,
	placeholder = 'Select...',
	searchPlaceholder = 'Search...',
	emptyLabel = 'No results found.',
	ariaLabel,
	disabled = false,
	id,
	'aria-describedby': ariaDescribedBy,
	'aria-invalid': ariaInvalid,
}: {
	options?: ComboboxOption[];
	// Listed above the other options, in a group of their own
	pinnedOptions?: ComboboxOption[];
	value: string | undefined;
	onChange: (value: string) => void;
	placeholder?: string;
	searchPlaceholder?: string;
	emptyLabel?: string;
	ariaLabel?: string;
	disabled?: boolean;
	// Set by FormControl, so the FormLabel names the trigger and errors are announced
	id?: string;
	'aria-describedby'?: string;
	'aria-invalid'?: boolean;
}) => {
	const [open, setOpen] = useState(false);
	const listId = useId();
	const selected = [...pinnedOptions, ...options].find((o) => o.id === value);

	const renderOption = (opt: ComboboxOption) => (
		<CommandItem
			key={opt.id}
			// The hint keeps a pinned option apart from a regular one with the same label: cmdk tells items apart by value
			value={[opt.label, opt.hint].join(' ').toLowerCase()}
			onSelect={() => {
				onChange(opt.id);
				setOpen(false);
			}}
		>
			{opt.icon}
			<span className="flex-1 truncate text-left">{opt.label}</span>
			{opt.hint && <span className="text-muted-foreground text-xs">{opt.hint}</span>}
			<Check className={cn('h-4 w-4', opt.id === value ? 'opacity-100' : 'opacity-0')} />
		</CommandItem>
	);

	return (
		<Popover open={open} onOpenChange={setOpen} modal>
			<PopoverTrigger asChild>
				<button
					id={id}
					type="button"
					role="combobox"
					aria-expanded={open}
					aria-controls={listId}
					aria-label={ariaLabel}
					aria-describedby={ariaDescribedBy}
					aria-invalid={ariaInvalid}
					className={selectTriggerVariants()}
					data-placeholder={selected ? undefined : ''}
					disabled={disabled}
				>
					{/* The trigger styles turn its child spans into clamped blocks, which would push a round icon's content off-centre */}
					{selected?.icon ? <span className="flex! shrink-0">{selected.icon}</span> : null}
					<span className="flex-1 truncate text-left">{selected ? selected.label : placeholder}</span>
					{selected?.hint && <span className="text-muted-foreground text-xs">{selected.hint}</span>}
					<ChevronsUpDown className="h-4 w-4 opacity-50" />
				</button>
			</PopoverTrigger>

			<PopoverContent variant="picker" align="start">
				<Command>
					<CommandInput placeholder={searchPlaceholder} />
					<CommandList id={listId}>
						<CommandEmpty>{emptyLabel}</CommandEmpty>

						{pinnedOptions.length > 0 && (
							<>
								<CommandGroup>{pinnedOptions.map(renderOption)}</CommandGroup>
								<CommandSeparator />
							</>
						)}
						<CommandGroup>{options.map(renderOption)}</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	);
};
