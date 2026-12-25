'use client';

import { useId, type ReactNode } from 'react';
import { Label } from '../label/label';
import { Textarea } from '../textarea/textarea';

type NoteComposerProps = {
	label: string;
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	/** Below the field, e.g. how many characters are still missing */
	hint?: string;
	error?: string;
	disabled?: boolean;
	/** The buttons, primary action last */
	actions: ReactNode;
};

/** A text field for a note with its actions, e.g. to save the note or to save it and change the record's state. */
export const NoteComposer = ({ label, value, onChange, placeholder, hint, error, disabled, actions }: NoteComposerProps) => {
	const id = useId();
	const hintId = `${id}-hint`;
	const errorId = `${id}-error`;

	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor={id} invalid={Boolean(error)}>
				{label}
			</Label>
			<Textarea
				id={id}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				placeholder={placeholder}
				disabled={disabled}
				autoGrow
				aria-invalid={Boolean(error)}
				aria-describedby={[hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined}
			/>
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<div className="flex flex-col gap-1">
					{hint ? (
						<p id={hintId} className="text-muted-foreground text-xs">
							{hint}
						</p>
					) : null}
					{error ? (
						<p id={errorId} role="alert" className="text-destructive text-sm">
							{error}
						</p>
					) : null}
				</div>
				<div className="ml-auto flex flex-wrap justify-end gap-2">{actions}</div>
			</div>
		</div>
	);
};
