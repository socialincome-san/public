'use client';

import { DEFAULT_TABLE_PAGE_SIZE } from '@/lib/table-page-size';
import { createContext, useContext, type ReactNode } from 'react';

const TablePageSizeContext = createContext<number>(DEFAULT_TABLE_PAGE_SIZE);

type TablePageSizeProviderProps = {
	pageSize: number | undefined;
	children: ReactNode;
};

// Default page size for tables that keep their query in the browser. Tables with their query in the URL
// get it on the server, through tableQueryFromSearchParams.
export const TablePageSizeProvider = ({ pageSize = DEFAULT_TABLE_PAGE_SIZE, children }: TablePageSizeProviderProps) => (
	<TablePageSizeContext.Provider value={pageSize}>{children}</TablePageSizeContext.Provider>
);

export const useDefaultTablePageSize = () => useContext(TablePageSizeContext);
