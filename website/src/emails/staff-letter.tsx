import type { ReactNode } from 'react';
import { LetterLayout } from './letter-layout';

// Staff emails are English only, go to a fixed list of receivers and have no unsubscribe group.
export const StaffLetter = ({ preview, title, children }: { preview: string; title: ReactNode; children: ReactNode }) => (
	<LetterLayout language="en" preview={preview} title={title} footer={{ address: 'Zurich, Switzerland' }}>
		{children}
	</LetterLayout>
);
