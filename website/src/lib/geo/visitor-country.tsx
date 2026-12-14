'use client';

import { type CountryCode } from '@/generated/prisma/enums';
import { createResolvedPromiseHook } from '@/lib/hooks/use-resolved-promise';
import { createContext, use, type ReactNode } from 'react';

const VisitorCountryContext = createContext<Promise<CountryCode | null>>(Promise.resolve(null));
const DonationInitialMonthlyIncomeContext = createContext<Promise<number | null>>(Promise.resolve(null));

const useResolvedVisitorCountry = createResolvedPromiseHook<CountryCode | null>();
const useResolvedMonthlyIncome = createResolvedPromiseHook<number | null>();

// The layout passes the country unresolved, so the static shell needs no request data.
export const VisitorCountryProvider = ({
	country,
	initialMonthlyIncome,
	children,
}: {
	country: Promise<CountryCode | null>;
	initialMonthlyIncome: Promise<number | null>;
	children: ReactNode;
}) => (
	<VisitorCountryContext value={country}>
		<DonationInitialMonthlyIncomeContext value={initialMonthlyIncome}>{children}</DonationInitialMonthlyIncomeContext>
	</VisitorCountryContext>
);

export const useIsSwissVisitor = () => useResolvedVisitorCountry(use(VisitorCountryContext))?.value === 'CH';

export const useDonationInitialMonthlyIncome = () => use(use(DonationInitialMonthlyIncomeContext));

// For event handlers: null until the income has streamed in, so they never wait for it.
export const useResolvedDonationInitialMonthlyIncome = () =>
	useResolvedMonthlyIncome(use(DonationInitialMonthlyIncomeContext))?.value ?? null;
