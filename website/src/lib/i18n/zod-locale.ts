import { z } from 'zod';
import { de, en, fr, it } from 'zod/locales';

const getZodLocaleConfig = (lang: string) => {
	switch (lang) {
		case 'de':
			return de();
		case 'fr':
			return fr();
		case 'it':
			return it();
		default:
			return en();
	}
};

export const configureZodLocale = (lang: string): void => {
	z.config(getZodLocaleConfig(lang));
};
