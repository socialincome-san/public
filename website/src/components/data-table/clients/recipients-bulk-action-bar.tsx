'use client';

import { Button } from '@socialincome/design-system/actions/button/button';
import { XIcon } from 'lucide-react';
import { type RefObject } from 'react';

type Props = {
	selectedCount: number;
	onSetStartDate: () => void;
	onSetGender: () => void;
	onClearSelection: () => void;
	startDateButtonRef?: RefObject<HTMLButtonElement | null>;
	genderButtonRef?: RefObject<HTMLButtonElement | null>;
};

export const RecipientsBulkActionBar = ({
	selectedCount,
	onSetStartDate,
	onSetGender,
	onClearSelection,
	startDateButtonRef,
	genderButtonRef,
}: Props) => {
	if (selectedCount <= 0) {
		return null;
	}

	return (
		<div className="sticky bottom-4 z-20 mt-4 flex justify-center">
			<section
				aria-label="Bulk recipient actions"
				data-testid="recipients-bulk-action-bar"
				className="bg-primary text-primary-foreground shadow-overlay flex flex-wrap items-center gap-1 rounded-full px-4 py-1.5 scheme-dark"
			>
				<span className="border-primary-foreground/20 mr-1 border-r pr-3 text-sm font-semibold">
					{selectedCount} selected
				</span>
				<Button ref={startDateButtonRef} type="button" variant="ghost" size="sm" onClick={onSetStartDate}>
					Set start date
				</Button>
				<Button ref={genderButtonRef} type="button" variant="ghost" size="sm" onClick={onSetGender}>
					Set gender
				</Button>
				<Button type="button" variant="ghost" size="icon-sm" aria-label="Clear selection" onClick={onClearSelection}>
					<XIcon aria-hidden="true" />
				</Button>
			</section>
		</div>
	);
};
