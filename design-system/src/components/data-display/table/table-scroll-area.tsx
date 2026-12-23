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
		const resizeObserver = new ResizeObserver(update);
		resizeObserver.observe(area);
		if (area.firstElementChild) {
			resizeObserver.observe(area.firstElementChild);
		}
		// Content can overflow without any box changing size, e.g. a longer word in a fixed-layout cell, or a class or
		// style change that widens a column. Only class and style are watched, so the tabindex and role set here don't
		// report back.
		const mutationObserver = new MutationObserver(update);
		mutationObserver.observe(area, {
			childList: true,
			subtree: true,
			characterData: true,
			attributes: true,
			attributeFilter: ['class', 'style'],
		});

		return () => {
			resizeObserver.disconnect();
			mutationObserver.disconnect();
		};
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
