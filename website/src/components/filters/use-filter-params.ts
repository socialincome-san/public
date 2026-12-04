'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useOptimistic, useTransition } from 'react';

const PANEL_QUERY_KEY = 'filters';
const VALUE_SEPARATOR = ',';

type UseFilterParamsOptions = {
	/** Query keys of the filters; clearAll removes exactly these */
	keys: string[];
	/** Panel state while the URL says nothing about it */
	defaultOpen?: boolean;
};

// A repeated key (?country=GH&country=SL) counts as not set: the server ignores it too
const getValues = (params: URLSearchParams, key: string) => {
	const entries = params.getAll(key);

	return entries.length === 1
		? entries[0]
				.split(VALUE_SEPARATOR)
				.map((value) => value.trim())
				.filter(Boolean)
		: [];
};

export const useFilterParams = ({ keys, defaultOpen = false }: UseFilterParamsOptions) => {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const [isPending, startTransition] = useTransition();
	// Optimistic, so the controls react at once and a second change made while the URL catches up builds on the
	// first instead of overwriting it
	const [query, setOptimisticQuery] = useOptimistic(searchParams.toString());
	const params = new URLSearchParams(query);

	const selected: Record<string, string[]> = {};
	for (const key of keys) {
		selected[key] = getValues(params, key);
	}

	const panelState = params.get(PANEL_QUERY_KEY);
	const isOpen = panelState === 'open' || (panelState !== 'closed' && defaultOpen);

	const updateParams = (update: (params: URLSearchParams) => void) => {
		const nextParams = new URLSearchParams(query);
		update(nextParams);
		const nextQuery = nextParams.toString();

		startTransition(() => {
			setOptimisticQuery(nextQuery);
			router.replace(nextQuery.length > 0 ? `${pathname}?${nextQuery}` : pathname, { scroll: false });
		});
	};

	return {
		/** Per filter key the selected values; a filter takes several, comma-separated in the URL */
		selected,
		isOpen,
		isPending,
		toggleFilter: (key: string, value: string) =>
			updateParams((nextParams) => {
				const values = getValues(nextParams, key);
				const nextValues = values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

				if (nextValues.length > 0) {
					nextParams.set(key, nextValues.join(VALUE_SEPARATOR));
				} else {
					nextParams.delete(key);
				}
			}),
		removeFilter: (key: string) => updateParams((nextParams) => nextParams.delete(key)),
		clearAll: () => updateParams((nextParams) => keys.forEach((key) => nextParams.delete(key))),
		setOpen: (open: boolean) =>
			updateParams((nextParams) => {
				// The default state stays out of the URL
				if (open === defaultOpen) {
					nextParams.delete(PANEL_QUERY_KEY);
				} else {
					nextParams.set(PANEL_QUERY_KEY, open ? 'open' : 'closed');
				}
			}),
	};
};
