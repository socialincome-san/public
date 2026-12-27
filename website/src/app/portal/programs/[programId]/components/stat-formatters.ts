import { formatCurrencyLocale, formatNumberLocale } from '@/lib/utils/string-utils';

export const formatStatMoney = (amount: number, currency: string) =>
	formatCurrencyLocale(amount, currency, 'de-CH', { compactThreshold: 1_000_000, currencyDisplay: 'code' });

export const formatStatNumber = (value: number, maximumFractionDigits = 0) =>
	formatNumberLocale(value, 'de-CH', { maximumFractionDigits, compactThreshold: 1_000_000 });
