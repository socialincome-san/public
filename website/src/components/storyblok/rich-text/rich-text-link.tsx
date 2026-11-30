'use client';

import { resolveRichTextHref } from '@/components/storyblok/rich-text/resolve-rich-text-href';
import type { RichTextLinkProps } from '@/components/storyblok/rich-text/rich-text.types';
import { useWebsiteBasePath } from '@/lib/i18n/website-currency';
import { TextLink } from '@socialincome/design-system/actions/text-link/text-link';
import type { ComponentProps, ReactNode } from 'react';

const buildLinkRel = (target?: string, rel?: string) => {
	if (target !== '_blank') {
		return rel;
	}

	const tokens = new Set(rel?.split(/\s+/).filter(Boolean) ?? []);
	tokens.add('noopener');
	tokens.add('noreferrer');

	return [...tokens].join(' ');
};

type Props = RichTextLinkProps & {
	variant: ComponentProps<typeof TextLink>['variant'];
	children: ReactNode;
};

export const RichTextLink = ({ href, linktype, target, rel, variant, children }: Props) => {
	const websiteBasePath = useWebsiteBasePath();
	const trimmedHref = href?.trim();

	return (
		<TextLink
			href={trimmedHref ? resolveRichTextHref(trimmedHref, websiteBasePath, linktype) : undefined}
			variant={variant}
			target={target}
			rel={buildLinkRel(target, rel)}
		>
			{children}
		</TextLink>
	);
};
