'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '../../../cn';

type TableScrollAreaProps = {
	children: ReactNode;
	label?: string;
	surface: 'none' | 'card';
};

/** The scroll container of a Table: focusable only while the table overflows, so tables that fit get no extra tab stop */
export const TableScrollArea = ({ children, label, surface }: TableScrollAreaProps) => {
	const ref = useRef<HTMLDivElement>(null);
	const [overflows, setOverflows] = useState(false);

	useEffect(() => {
		const area = ref.current;
		if (!area) {
			return;
		}
		const update = () => setOverflows(area.scrollWidth > area.clientWidth || area.scrollHeight > area.clientHeight);
		// Also reports the size once when it starts observing. The table is observed too: it can grow wider than the
		// area without the area changing size.
		const observer = new ResizeObserver(update);
		observer.observe(area);
		if (area.firstElementChild) {
			observer.observe(area.firstElementChild);
		}

		return () => observer.disconnect();
	}, []);

	return (
		<div
			ref={ref}
			role={overflows && label ? 'region' : undefined}
			aria-label={overflows && label ? label : undefined}
			tabIndex={overflows ? 0 : undefined}
			className={cn(
				'focus-visible:ring-ring relative w-full overflow-auto focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset',
				surface === 'card' && 'bg-card shadow-card rounded-xl border',
			)}
		>
			{children}
		</div>
	);
};
