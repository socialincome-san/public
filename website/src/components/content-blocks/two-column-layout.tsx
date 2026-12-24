import type { TwoColumnText } from '@/generated/storyblok/types/109655/storyblok-components';
import { cn } from '@socialincome/design-system/cn';
import type { ReactNode } from 'react';

type Props = {
	leftColumn?: ReactNode;
	rightColumn?: ReactNode;
	columnRatio?: TwoColumnText['columnRatio'];
	// Cards: a column is a card, so the columns move closer together
	content?: 'text' | 'cards';
	verticalAlign?: 'top' | 'center';
};

const defaultColumnRatio = 'oneThirdTwoThirds';

const widthClassesByColumnRatio = {
	'': { left: 'sm:w-1/3', right: 'sm:w-2/3' },
	oneThirdTwoThirds: { left: 'sm:w-1/3', right: 'sm:w-2/3' },
	halfHalf: { left: 'sm:w-1/2', right: 'sm:w-1/2' },
	twoThirdsOneThird: { left: 'sm:w-2/3', right: 'sm:w-1/3' },
};

export const TwoColumnLayout = ({
	leftColumn,
	rightColumn,
	columnRatio,
	content = 'text',
	verticalAlign = 'top',
}: Props) => {
	if (!leftColumn && !rightColumn) {
		return null;
	}

	const widthClasses = widthClassesByColumnRatio[columnRatio ?? defaultColumnRatio];
	// Centers inside the column instead of centering the column, so cards next to each other keep the same height
	const columnClass = cn('min-w-0', verticalAlign === 'center' && 'sm:flex sm:flex-col sm:justify-center');

	return (
		<div
			className={cn(
				'text-foreground flex flex-col gap-6 text-lg in-[.scheme-dark]:text-inherit sm:flex-row',
				content !== 'cards' && 'sm:gap-14',
			)}
		>
			<div className={cn(columnClass, widthClasses.left)}>{leftColumn}</div>
			<div className={cn(columnClass, widthClasses.right)}>{rightColumn}</div>
		</div>
	);
};
