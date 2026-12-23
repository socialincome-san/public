'use client';

import { CountryFlag } from '@/components/country-flag';
import { CountryCode } from '@/generated/prisma/enums';
import type { ComponentProps } from 'react';

type CountryFlagCellProps = {
	country?: CountryCode | null;
	fallbackCountry?: CountryCode | null;
	placeholder?: string;
	size?: ComponentProps<typeof CountryFlag>['size'];
};

export const CountryFlagCell = ({ country, fallbackCountry, placeholder = '-', size }: CountryFlagCellProps) => {
	const resolvedCountry = country ?? fallbackCountry;

	if (!resolvedCountry) {
		return <span className="text-muted-foreground">{placeholder}</span>;
	}

	return <CountryFlag country={resolvedCountry} size={size} />;
};
