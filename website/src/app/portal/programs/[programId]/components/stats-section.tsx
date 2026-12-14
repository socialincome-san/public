import { Card } from '@socialincome/design-system/data-display/card/card';
import { type PropsWithChildren } from 'react';
import { SectionTitle } from './section-title';

export const StatsSection = ({ children }: PropsWithChildren) => (
	<div className="space-y-4">
		<SectionTitle>Statistics</SectionTitle>
		<Card>
			<div className="space-y-6">{children}</div>
		</Card>
	</div>
);
