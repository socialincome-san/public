'use client';

import { createResolvedPromiseHook } from '@/lib/hooks/use-resolved-promise';
import { createContext, use, type ReactNode } from 'react';

const InitialMonthlyIncomeContext = createContext<Promise<number | null>>(Promise.resolve(null));

const useResolvedMonthlyIncome = createResolvedPromiseHook<number | null>();

// The layout passes the visitor country's average income unresolved, so the static shell needs no request data.
export const InitialMonthlyIncomeProvider = ({
	monthlyIncome,
	children,
}: {
	monthlyIncome: Promise<number | null>;
	children: ReactNode;
}) => <InitialMonthlyIncomeContext value={monthlyIncome}>{children}</InitialMonthlyIncomeContext>;

// Null until the income has streamed in, so donation forms render in the static shell without waiting for it.
export const useInitialMonthlyIncome = () => useResolvedMonthlyIncome(use(InitialMonthlyIncomeContext))?.value ?? null;
