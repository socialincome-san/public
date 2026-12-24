import type { HeadingSize } from '@socialincome/design-system/layout/section-heading/heading-styles';
import type { ReactElement } from 'react';

export type RichTextLinkProps = {
	href?: string;
	linktype?: string;
	target?: string;
	rel?: string;
};

export type RichTextAlignment = 'left' | 'center' | 'middle' | 'right';

export type RichTextAlignmentProps = {
	textAlign?: unknown;
	align?: unknown;
	alignment?: unknown;
};

export type RichTextHeadingProps = RichTextAlignmentProps & {
	level: HeadingSize;
};

export type RichTextTableCellProps = {
	colspan?: number;
	rowspan?: number;
	colwidth?: number[];
	backgroundColor?: string;
};

// Blocks that load data on the server come in already rendered, by the `_uid` of their block
export type ServerBloks = Partial<Record<string, ReactElement>>;
