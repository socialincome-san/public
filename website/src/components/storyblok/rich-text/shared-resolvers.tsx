'use client';

import { RichTextLink } from '@/components/storyblok/rich-text/rich-text-link';
import type {
	RichTextAlignment,
	RichTextAlignmentProps,
	RichTextHeadingProps,
	RichTextLinkProps,
	RichTextTableCellProps,
} from '@/components/storyblok/rich-text/rich-text.types';
import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { cn } from '@socialincome/design-system/cn';
import { Table, TableBody, TableCell, TableHead, TableRow } from '@socialincome/design-system/data-display/table/table';
import { headingStyles, type HeadingSize } from '@socialincome/design-system/layout/section-heading/heading-styles';
import { createElement, ReactNode } from 'react';
import {
	MARK_LINK,
	NODE_HEADING,
	NODE_LI,
	NODE_OL,
	NODE_PARAGRAPH,
	NODE_TABLE,
	NODE_TABLE_CELL,
	NODE_TABLE_HEADER,
	NODE_TABLE_ROW,
	NODE_UL,
	render,
	type RenderOptions,
} from 'storyblok-rich-text-react-renderer';

const alignmentClassNames: Record<RichTextAlignment, string> = {
	left: 'text-left',
	center: 'text-center',
	middle: 'text-center',
	right: 'text-right',
};

const isRichTextAlignment = (value: unknown): value is RichTextAlignment =>
	value === 'left' || value === 'center' || value === 'middle' || value === 'right';

export const getRichTextAlignmentClassName = ({ textAlign, align, alignment }: RichTextAlignmentProps = {}) => {
	const value = textAlign ?? align ?? alignment;

	return isRichTextAlignment(value) ? alignmentClassNames[value] : undefined;
};

export const storyblokRichTextMarkResolvers = {
	[MARK_LINK]: (children: ReactNode, props: RichTextLinkProps) => (
		<RichTextLink {...props} variant="strong">
			{children}
		</RichTextLink>
	),
};

const renderHeading = (children: ReactNode, props: RichTextHeadingProps, level = props.level, size = level) =>
	createElement(`h${level}`, { className: cn(headingStyles[size], 'my-4', getRichTextAlignmentClassName(props)) }, children);

const HEADING_SIZES: HeadingSize[] = [2, 3, 4, 5, 6];
const SUBHEADING_SIZE_STEPS = 2;

const toSubheadingSize = (level: number) => HEADING_SIZES.find((size) => size >= level) ?? 6;

// A heading can sit in a blockquote or a list item
const collectHeadingLevels = (nodes: StoryblokRichTextDoc['content']): number[] =>
	nodes.flatMap((node) => [
		...(node.type === 'heading' && node.attrs.level ? [node.attrs.level] : []),
		...('content' in node && node.content ? collectHeadingLevels(node.content) : []),
	]);

/**
 * Headings for a text right below a page title. Editors pick any level, so the largest one used becomes an h2 and
 * the others follow, which keeps the outline without a gap. They are sized as subheadings, or a Heading 2 would be
 * as large as the title above it.
 */
export const createSubheadingResolver = (document: StoryblokRichTextDoc) => {
	const shift = 2 - Math.min(...collectHeadingLevels(document.content));

	return (children: ReactNode, props: RichTextHeadingProps) => {
		const level = toSubheadingSize(props.level + shift);

		return renderHeading(children, props, level, toSubheadingSize(level + SUBHEADING_SIZE_STEPS));
	};
};

// Text takes the color of the surface around it, so it also reads on a dark card
const storyblokRichTextBasicNodeResolvers = {
	[NODE_HEADING]: (children: ReactNode, props: RichTextHeadingProps) => renderHeading(children, props),
	[NODE_UL]: (children: ReactNode) => <ul className="my-4 list-disc space-y-1 pl-6">{children}</ul>,
	[NODE_OL]: (children: ReactNode) => <ol className="my-4 list-decimal space-y-1 pl-6">{children}</ol>,
	[NODE_LI]: (children: ReactNode) => <li className="my-1 *:m-0 *:p-0 [&::marker]:text-current">{children}</li>,
	[NODE_PARAGRAPH]: (children: ReactNode, props?: RichTextAlignmentProps) => (
		<p className={cn('my-4', getRichTextAlignmentClassName(props))}>{children}</p>
	),
};

// Storyblok stores merged cells as a single cell carrying colspan/rowspan, so these have to be
// forwarded to the DOM or the merged content collapses into one column and the row looks empty.
const getRichTextTableCellSpanProps = ({ colspan, rowspan }: RichTextTableCellProps = {}) => ({
	colSpan: colspan && colspan > 1 ? colspan : undefined,
	rowSpan: rowspan && rowspan > 1 ? rowspan : undefined,
});

const storyblokRichTextTableNodeResolvers = {
	[NODE_TABLE]: (children: ReactNode) => (
		<div className="my-6">
			<Table>
				<TableBody>{children}</TableBody>
			</Table>
		</div>
	),
	[NODE_TABLE_HEADER]: (children: ReactNode, props?: RichTextTableCellProps) => (
		<TableHead variant="content" {...getRichTextTableCellSpanProps(props)}>
			{children}
		</TableHead>
	),
	[NODE_TABLE_ROW]: (children: ReactNode) => <TableRow>{children}</TableRow>,
	[NODE_TABLE_CELL]: (children: ReactNode, props?: RichTextTableCellProps) => (
		<TableCell {...getRichTextTableCellSpanProps(props)}>{children}</TableCell>
	),
};

export const storyblokRichTextNodeResolvers = {
	...storyblokRichTextBasicNodeResolvers,
	...storyblokRichTextTableNodeResolvers,
};

// The library declares no return type for render
export const renderRichText: (document: StoryblokRichTextDoc, options: RenderOptions) => ReactNode = render;

export type RichTextBlok = Record<string, unknown> & { component: string };

// The renderer drops `component` from the props it hands to `blokResolvers`, so bloks are resolved by name in
// `defaultBlokResolver` and narrowed with this guard.
export const isRichTextBlok = <T extends { component: string }>(
	blok: RichTextBlok,
	component: T['component'],
): blok is RichTextBlok & T => blok.component === component;
