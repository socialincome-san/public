import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import type { ReactNode } from 'react';

type Props = {
	// A link target, e.g. of the hero's call to action
	id?: string;
	title: string;
	children: ReactNode;
};

export const SdgSection = ({ id, title, children }: Props) => (
	<section id={id} className="space-y-8">
		<SectionHeading align="left" size={4} bold>
			{title}
		</SectionHeading>
		{children}
	</section>
);
