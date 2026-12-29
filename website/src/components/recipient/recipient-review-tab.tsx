'use client';

import { formatRecentReviewDate, formatReviewDate, summarizeReviewReason } from '@/components/recipient/review-reason';
import { resultFail } from '@/lib/result';
import { handleResult } from '@/lib/result-client';
import { addRecipientReviewNoteAction, getRecipientReviewAction } from '@/modules/recipients/recipient-review.actions';
import {
	RECIPIENT_REVIEW_NOTE_MAX_LENGTH,
	RECIPIENT_REVIEW_NOTE_MIN_LENGTH,
	type RecipientReview,
	type RecipientReviewHistoryEntry,
	type RecipientReviewReason,
} from '@/modules/recipients/recipient.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { NoteList } from '@socialincome/design-system/data-display/note-list/note-list';
import { Alert, AlertDescription, AlertTitle } from '@socialincome/design-system/feedback/alert/alert';
import { NoteComposer } from '@socialincome/design-system/forms/note-composer/note-composer';
import { useEffect, useState, useTransition, type ReactNode } from 'react';

type LoadedReview = { review: RecipientReview; error: null } | { review: null; error: string };
type ReviewNote = Extract<RecipientReviewHistoryEntry, { type: 'note' }>['note'];
type ReviewCase = Extract<RecipientReviewHistoryEntry, { type: 'case' }>['reviewCase'];
type ReviewAction = 'flag' | 'unflag' | 'note';

/** Where the note form opens: under the case with this id, or on top to flag anew */
type ComposerTarget = string;
const NEW_FLAG: ComposerTarget = 'new-flag';

const noteLabels = {
	flag: { label: 'Flagged', labelVariant: 'destructive' },
	// The unflag needs no tag: it sits under the entry it resolved, which says Resolved
	unflag: {},
	note: {},
} as const;

const caseTitle = (reason: RecipientReviewReason) =>
	reason.type === 'manual-flag' ? 'Flagged for review' : summarizeReviewReason(reason);

const caseText = (reason: RecipientReviewReason) =>
	reason.type === 'manual-flag'
		? reason.note
		: `${reason.payoutCount} payouts reached the recipient, but the program plans ${reason.expectedPayoutCount}. Flagged with the payout of ${formatReviewDate(reason.since)}.`;

export const RecipientReviewTab = ({ recipientId }: { recipientId: string }) => {
	const [loaded, setLoaded] = useState<LoadedReview | null>(null);
	const [selected, setSelected] = useState<ComposerTarget | null>(null);
	const [text, setText] = useState('');
	const [saveError, setSaveError] = useState<string | undefined>();
	const [isPending, startTransition] = useTransition();
	// Notes carry the real time they were written, so they are compared with the real clock, not the app's `now()`
	const [now, setNow] = useState(() => new Date());

	useEffect(() => {
		let ignore = false;
		void getRecipientReviewAction(recipientId)
			.catch(() => resultFail('Could not load the review.'))
			.then((result) => {
				if (!ignore) {
					setLoaded(result.success ? { review: result.data, error: null } : { review: null, error: result.error });
				}
			});

		return () => {
			ignore = true;
		};
	}, [recipientId]);

	if (!loaded) {
		return <p>Loading…</p>;
	}
	if (!loaded.review) {
		return (
			<Alert variant="destructive">
				<AlertTitle>Error</AlertTitle>
				<AlertDescription>{loaded.error}</AlertDescription>
			</Alert>
		);
	}

	const { history } = loaded.review;
	const openCase = history.flatMap((entry) =>
		entry.type === 'case' && entry.reviewCase.status === 'open' ? [entry.reviewCase] : [],
	)[0];
	const target: ComposerTarget = selected ?? openCase?.id ?? NEW_FLAG;
	const noteLength = text.trim().length;
	const missingCharacters = RECIPIENT_REVIEW_NOTE_MIN_LENGTH - noteLength;
	const excessCharacters = noteLength - RECIPIENT_REVIEW_NOTE_MAX_LENGTH;
	const cannotSave = isPending || missingCharacters > 0 || excessCharacters > 0;
	const lengthHint =
		excessCharacters > 0
			? `At most ${RECIPIENT_REVIEW_NOTE_MAX_LENGTH} characters, ${excessCharacters} too many.`
			: noteLength > 0 && missingCharacters > 0
				? `At least ${RECIPIENT_REVIEW_NOTE_MIN_LENGTH} characters, ${missingCharacters} more needed.`
				: undefined;

	const select = (next: ComposerTarget) => {
		// Switching would clear the draft that is being saved, which is needed again if the save fails
		if (isPending) {
			return;
		}
		setSelected(next);
		setText('');
		setSaveError(undefined);
	};

	const save = (action: ReviewAction, caseId?: string) =>
		startTransition(async () => {
			const result = await addRecipientReviewNoteAction({ recipientId, action, text, caseId }).catch(() =>
				resultFail('Could not save the note. Please try again.'),
			);
			handleResult(result, {
				onSuccess: (review) => {
					setLoaded(
						review
							? { review, error: null }
							: { review: null, error: 'The note was saved, but the review could not be reloaded. Please reopen it.' },
					);
					setNow(new Date());
					// After a flag or unflag the form follows to the open flag, or to flagging anew
					setSelected(action === 'note' ? (caseId ?? null) : null);
					setText('');
					setSaveError(undefined);
				},
				onError: setSaveError,
			});
		});

	const composer = (placeholder: string, actions: ReactNode) => (
		<NoteComposer
			label="Review note"
			value={text}
			onChange={setText}
			placeholder={placeholder}
			hint={lengthHint}
			error={saveError}
			disabled={isPending}
			actions={actions}
		/>
	);

	const caseComposer = (reviewCase: ReviewCase) =>
		reviewCase.status === 'open'
			? composer(
					'What did you check, and what did you find?',
					<>
						<Button variant="outline" size="sm" disabled={cannotSave} onClick={() => save('note', reviewCase.id)}>
							Save note but keep flag
						</Button>
						<Button size="sm" disabled={cannotSave} onClick={() => save('unflag', reviewCase.id)}>
							Unflag
						</Button>
					</>,
				)
			: composer(
					'Add to this resolved flag, e.g. what happened since.',
					<Button size="sm" disabled={cannotSave} onClick={() => save('note', reviewCase.id)}>
						Save note
					</Button>,
				);

	const dates = (date: Date) => ({
		date: formatRecentReviewDate(date, now),
		dateDetail: formatReviewDate(date, true),
	});

	const toNoteEntry = (note: ReviewNote) => ({
		id: note.id,
		author: note.authorName,
		text: note.text,
		...dates(note.createdAt),
		...noteLabels[note.action],
	});

	const toNoteListItem = (entry: RecipientReviewHistoryEntry) => {
		if (entry.type === 'note') {
			return toNoteEntry(entry.note);
		}

		const { reviewCase } = entry;
		const isOpen = reviewCase.status === 'open';
		const manualFlag = reviewCase.reasons.find((reason) => reason.type === 'manual-flag');

		return {
			id: reviewCase.id,
			title: reviewCase.reasons.map(caseTitle).join(' · '),
			label: isOpen ? 'Flagged' : 'Resolved',
			labelVariant: isOpen ? ('destructive' as const) : ('verified' as const),
			author: manualFlag ? (manualFlag.authorName ?? 'Unknown user') : 'Automatic check',
			...(reviewCase.openedAt ? dates(reviewCase.openedAt) : { date: '' }),
			text: reviewCase.reasons.flatMap((reason) => caseText(reason) ?? []).join('\n'),
			collapsible: !isOpen,
			highlighted: isOpen,
			action: { label: 'Add note', onClick: () => select(reviewCase.id) },
			footer: target === reviewCase.id ? caseComposer(reviewCase) : undefined,
			replies: [...(reviewCase.resolution ? [reviewCase.resolution] : []), ...reviewCase.notes]
				.sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
				.map(toNoteEntry),
		};
	};

	return (
		<div className="flex flex-col gap-6">
			{openCase ? null : target === NEW_FLAG ? (
				composer(
					'Why does this recipient need attention?',
					<Button size="sm" disabled={cannotSave} onClick={() => save('flag')}>
						Flag for review
					</Button>,
				)
			) : (
				<div>
					<Button variant="outline" size="sm" onClick={() => select(NEW_FLAG)}>
						Flag for review
					</Button>
				</div>
			)}

			<NoteList
				ariaLabel="Review history"
				emptyMessage="No flags yet. Flag the recipient with a note to put them on the needs attention list."
				items={history.map(toNoteListItem)}
			/>
		</div>
	);
};
