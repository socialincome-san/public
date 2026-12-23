'use client';

import { useEffect } from 'react';
import { configureZodLocale } from './zod-locale';

type Props = {
	lang: string;
};

export const ZodLocaleProvider = ({ lang }: Props) => {
	if (typeof window !== 'undefined') {
		configureZodLocale(lang);
	}

	useEffect(() => {
		configureZodLocale(lang);
	}, [lang]);

	return null;
};
