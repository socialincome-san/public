import { Button } from '@socialincome/design-system/actions/button/button';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import NextLink from 'next/link';
import type { ReactNode } from 'react';

type Cta = {
	href: string;
	label: string;
};

type Props = {
	heading?: ReactNode;
	cta?: Cta;
	children: ReactNode;
};

export const CampaignsGridSection = ({ heading, cta, children }: Props) => (
	<>
		{heading ? (
			<div className="mb-8 md:mb-10">
				<SectionHeading>{heading}</SectionHeading>
			</div>
		) : null}
		{children}
		{cta && (
			<div className="mt-10 flex justify-center">
				<Button variant="outline" asChild>
					<NextLink href={cta.href}>{cta.label}</NextLink>
				</Button>
			</div>
		)}
	</>
);
