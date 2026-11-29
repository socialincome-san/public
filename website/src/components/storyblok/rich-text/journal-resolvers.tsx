'use client';

import { RichTextLink } from '@/components/storyblok/rich-text/rich-text-link';
import type {
	RichTextAlignmentProps,
	RichTextHeadingProps,
	RichTextLinkProps,
} from '@/components/storyblok/rich-text/rich-text.types';
import {
	getRichTextAlignmentClassName,
	storyblokRichTextNodeResolvers,
} from '@/components/storyblok/rich-text/shared-resolvers';
import { cn } from '@socialincome/design-system/cn';
import { Table, TableBody } from '@socialincome/design-system/data-display/table/table';
import type { HeadingSize } from '@socialincome/design-system/layout/section-heading/heading-styles';
import { createElement, type ComponentProps, type ReactNode } from 'react';
import {
	MARK_BOLD,
	MARK_LINK,
	NODE_HEADING,
	NODE_LI,
	NODE_OL,
	NODE_PARAGRAPH,
	NODE_TABLE,
	NODE_UL,
} from 'storyblok-rich-text-react-renderer';

const journalHeadingStyles: Record<HeadingSize, string> = {
	1: 'text-5xl md:text-6xl',
	2: 'text-2xl md:text-3xl font-medium',
	3: 'text-xl md:text-2xl',
	4: 'text-lg md:text-xl',
	5: 'text-base md:text-lg',
	6: 'text-sm md:text-base',
};

const createLinkResolver =
	(variant: ComponentProps<typeof RichTextLink>['variant']) => (children: ReactNode, props: RichTextLinkProps) => (
		<RichTextLink {...props} variant={variant}>
			{children}
		</RichTextLink>
	);

export const journalRichTextMarkResolvers = {
	[MARK_BOLD]: (children: ReactNode) => <strong className="font-medium text-inherit!">{children}</strong>,
	[MARK_LINK]: createLinkResolver('journal'),
};

export const footnoteRichTextMarkResolvers = {
	...journalRichTextMarkResolvers,
	[MARK_LINK]: createLinkResolver('inheritColor'),
};

export const bannerRichTextMarkResolvers = {
	...journalRichTextMarkResolvers,
	[MARK_LINK]: createLinkResolver('inheritColor'),
};

export const journalRichTextNodeResolvers = {
	...storyblokRichTextNodeResolvers,
	[NODE_HEADING]: (children: ReactNode, props: RichTextHeadingProps) =>
		createElement(
			`h${props.level}`,
			{ className: cn(journalHeadingStyles[props.level], 'my-4 text-foreground!', getRichTextAlignmentClassName(props)) },
			children,
		),
	[NODE_PARAGRAPH]: (children: ReactNode, props?: RichTextAlignmentProps) => (
		<p className={cn('my-4 text-lg leading-relaxed md:text-xl', getRichTextAlignmentClassName(props))}>{children}</p>
	),
	[NODE_UL]: (children: ReactNode) => <ul className="my-4 list-disc space-y-1 pl-6 text-lg md:text-xl">{children}</ul>,
	[NODE_OL]: (children: ReactNode) => <ol className="my-4 list-decimal space-y-1 pl-6 text-lg md:text-xl">{children}</ol>,
	[NODE_LI]: (children: ReactNode) => <li className="[&::marker]:text-foreground my-1 *:m-0 *:p-0">{children}</li>,
	[NODE_TABLE]: (children: ReactNode) => (
		<div
			className={cn(
				'text-foreground my-6',
				// Cell content is rendered by the paragraph/list resolvers above, so scale it
				// down here to keep tables smaller than the article body text.
				'[&_li]:my-0 [&_ol]:my-0 [&_p]:my-0 [&_ul]:my-0',
				'[&_ol]:text-base [&_p]:text-base [&_ul]:text-base',
				'md:[&_ol]:text-lg md:[&_p]:text-lg md:[&_ul]:text-lg',
			)}
		>
			<Table>
				<TableBody>{children}</TableBody>
			</Table>
		</div>
	),
};

// Font size stays on the banner itself, which switches it on the `smallText` flag.
export const bannerRichTextNodeResolvers = {
	...journalRichTextNodeResolvers,
	[NODE_PARAGRAPH]: (children: ReactNode, props?: RichTextAlignmentProps) => (
		<p className={cn('my-4 leading-normal first:mt-0 last:mb-0', getRichTextAlignmentClassName(props))}>{children}</p>
	),
	// Numbers drawn as text instead of list markers: markers use tabular figures and hang left of the banner's text
	[NODE_OL]: (children: ReactNode) => (
		<ol className="my-4 list-none space-y-1 pl-0 [counter-reset:banner-list] *:relative *:pl-[1.5em] *:[counter-increment:banner-list] *:before:absolute *:before:left-0 *:before:content-[counter(banner-list)_'.'] first:mt-0 last:mb-0">
			{children}
		</ol>
	),
};

export const footnoteRichTextNodeResolvers = {
	...journalRichTextNodeResolvers,
	// Footnotes are already small, so keep the default table sizing instead of the article one.
	[NODE_TABLE]: storyblokRichTextNodeResolvers[NODE_TABLE],
	[NODE_HEADING]: (children: ReactNode, props: RichTextHeadingProps) =>
		createElement(
			`h${props.level}`,
			{ className: cn('my-1 text-muted-foreground leading-snug', getRichTextAlignmentClassName(props)) },
			children,
		),
	[NODE_PARAGRAPH]: (children: ReactNode, props?: RichTextAlignmentProps) => (
		<p className={cn('text-muted-foreground my-1 leading-snug', getRichTextAlignmentClassName(props))}>{children}</p>
	),
	[NODE_UL]: (children: ReactNode) => <ul className="text-muted-foreground my-1 list-disc pl-6 leading-snug">{children}</ul>,
	[NODE_OL]: (children: ReactNode) => (
		<ol className="text-muted-foreground my-1 list-decimal pl-6 leading-snug">{children}</ol>
	),
	[NODE_LI]: (children: ReactNode) => <li className="[&::marker]:text-muted-foreground">{children}</li>,
};
