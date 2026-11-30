import { cva, type VariantProps } from 'class-variance-authority';
import NextLink, { type LinkProps } from 'next/link';
import type { ReactNode } from 'react';

const textLinkVariants = cva('', {
	variants: {
		variant: {
			strong: 'text-primary font-medium underline underline-offset-4',
			primary: 'text-primary underline underline-offset-4',
			inherit: 'text-inherit underline underline-offset-4',
			plain: '',
		},
	},
	defaultVariants: {
		variant: 'primary',
	},
});

type TextLinkProps = VariantProps<typeof textLinkVariants> & {
	// Without a target the text keeps the look of a link but is not one
	href?: LinkProps['href'];
	target?: string;
	rel?: string;
	children: ReactNode;
};

export const TextLink = ({ href, target, rel, variant, children }: TextLinkProps) => {
	const className = textLinkVariants({ variant }) || undefined;

	if (!href) {
		return <span className={className}>{children}</span>;
	}

	return (
		<NextLink href={href} className={className} target={target} rel={rel}>
			{children}
		</NextLink>
	);
};
