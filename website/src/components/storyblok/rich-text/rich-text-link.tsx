'use client';

import { resolveRichTextHref } from '@/components/storyblok/rich-text/resolve-rich-text-href';
import type { RichTextLinkProps } from '@/components/storyblok/rich-text/rich-text.types';
import { useWebsiteBasePath } from '@/lib/i18n/website-currency';
import NextLink from 'next/link';
import type { ReactNode } from 'react';

const buildLinkRel = (target?: string, rel?: string) => {
	if (target !== '_blank') {
		return rel;
	}

	const tokens = new Set(rel?.split(/\s+/).filter(Boolean) ?? []);
	tokens.add('noopener');
	tokens.add('noreferrer');

	return [...tokens].join(' ');
};

const variantClassNames = {
	content: 'text-primary font-medium underline underline-offset-4',
	journal: 'text-primary underline underline-offset-4',
	inheritColor: 'text-inherit underline underline-offset-4',
	plain: undefined,
};

type Props = RichTextLinkProps & {
	variant: keyof typeof variantClassNames;
	children: ReactNode;
};

export const RichTextLink = ({ href, linktype, target, rel, variant, children }: Props) => {
	const websiteBasePath = useWebsiteBasePath();
	const className = variantClassNames[variant];
	const trimmedHref = href?.trim();

	if (!trimmedHref) {
		return <span className={className}>{children}</span>;
	}

	return (
		<NextLink
			href={resolveRichTextHref(trimmedHref, websiteBasePath, linktype)}
			className={className}
			target={target}
			rel={buildLinkRel(target, rel)}
		>
			{children}
		</NextLink>
	);
};
