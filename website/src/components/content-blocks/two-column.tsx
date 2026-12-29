import { blockMargins } from '@/components/content-blocks/block-margins';
import { isCardBackground, Surface } from '@/components/content-blocks/rich-text-surface';
import { TwoColumnLayout } from '@/components/content-blocks/two-column-layout';
import type { Text, TwoColumn } from '@/generated/storyblok/types/109655/storyblok-components';
import { cn } from '@socialincome/design-system/cn';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import type { ReactNode } from 'react';

type Props = {
	blok: TwoColumn;
	leftColumn?: ReactNode;
	rightColumn?: ReactNode;
};

type ColumnProps = {
	background: Text['background'];
	centered: boolean;
	children: ReactNode;
};

// The columns hold nested CMS blocks, whose own block spacing and width are reset
const nestedBlockResetClass = '[&>*]:m-0 [&>*]:w-full [&>*]:max-w-none [&>*]:px-0';

// The card has padding of its own, so the outer margins of a text block at its top or bottom are dropped
const trimClass = '[&>*:first-child>*>*:first-child]:mt-0 [&>*:last-child>*>*:last-child]:mb-0';

const Column = ({ background, centered, children }: ColumnProps) => (
	<Surface background={background}>
		<div
			className={cn(
				nestedBlockResetClass,
				isCardBackground(background) && trimClass,
				isCardBackground(background) && centered && 'flex h-full flex-col justify-center',
			)}
		>
			{children}
		</div>
	</Surface>
);

const toBackground = (value: unknown): Text['background'] => (value === 'white' || value === 'darkBlue' ? value : undefined);

export const TwoColumnBlock = ({ blok, leftColumn, rightColumn }: Props) => {
	const { columnRatio } = blok;

	if (!leftColumn && !rightColumn) {
		return null;
	}

	const leftBackground = toBackground(blok.leftBackground);
	const rightBackground = toBackground(blok.rightBackground);
	const centered = blok.verticalAlignment === 'center';

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<TwoColumnLayout
				leftColumn={
					leftColumn ? (
						<Column background={leftBackground} centered={centered}>
							{leftColumn}
						</Column>
					) : undefined
				}
				rightColumn={
					rightColumn ? (
						<Column background={rightBackground} centered={centered}>
							{rightColumn}
						</Column>
					) : undefined
				}
				columnRatio={columnRatio}
				content={leftBackground || rightBackground ? 'cards' : 'text'}
				verticalAlign={centered ? 'center' : 'top'}
			/>
		</BlockWrapper>
	);
};
