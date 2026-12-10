import { blockMargins } from '@/components/content-blocks/block-margins';
import { EXTRA_WIDE_BREAKOUT_CLASSES } from '@/components/storyblok/journal/rich-text/table';
import type { Text, ThreeColumnText, TwoColumnText } from '@/generated/storyblok/types/109655/storyblok-components';
import { cn } from '@socialincome/design-system/cn';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import type { ReactNode } from 'react';

export type TextBlockPlacement = 'page' | 'article';

type Props = {
	blok: Text | TwoColumnText | ThreeColumnText;
	// On a page the block has margins of its own, in a journal article it sits in the text column
	placement: TextBlockPlacement;
	// In an article: breaks out of the text column
	wide?: boolean;
	children: ReactNode;
};

export const TextBlockFrame = ({ blok, placement, wide, children }: Props) =>
	placement === 'article' ? (
		// `not-prose` keeps the article's text styles off the block. The base styles still color every h1 inside
		// `prose`, which would be dark on a dark card.
		<div
			className={cn('not-prose my-8 [&_h1]:text-inherit', wide && EXTRA_WIDE_BREAKOUT_CLASSES)}
			{...storyblokEditable(blok)}
		>
			{children}
		</div>
	) : (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{children}
		</BlockWrapper>
	);
