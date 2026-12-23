import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { type ReactNode } from 'react';

export const CountryStatisticsSection = ({ title, children }: { title: string; children: ReactNode }) => (
	<BlockWrapper>
		<section className="mx-auto flex max-w-4xl flex-col items-center gap-6">
			<h2 className="text-primary text-center text-4xl leading-tight font-bold">{title}</h2>
			{children}
		</section>
	</BlockWrapper>
);
