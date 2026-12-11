'use client';

import { mainWebsiteLanguages, websiteCurrencies, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { Button } from '@socialincome/design-system/actions/button/button';
import { SegmentedToggle } from '@socialincome/design-system/actions/segmented-toggle/segmented-toggle';
import { Card } from '@socialincome/design-system/data-display/card/card';
import { Input } from '@socialincome/design-system/forms/input/input';
import { Label } from '@socialincome/design-system/forms/label/label';
import { Check, Copy, ExternalLink, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, useSyncExternalStore } from 'react';
import {
	buildPaybackLink,
	parsePaybackAmount,
	PAYBACK_NAME_MAX_LENGTH,
	toPaybackName,
	type PaybackAudience,
} from './payback-link';

type Props = {
	defaultLanguage: WebsiteLanguage;
	defaultCurrency: WebsiteCurrency;
};

const COPIED_FEEDBACK_MS = 2000;

const subscribeToNothing = () => () => undefined;

export const PaybackLinkBuilder = ({ defaultLanguage, defaultCurrency }: Props) => {
	const t = useTranslations('website-donate.payback');
	const amountId = useId();
	const nameId = useId();
	const linkId = useId();
	const [amountText, setAmountText] = useState('');
	const [currency, setCurrency] = useState(defaultCurrency);
	const [name, setName] = useState('');
	const [audience, setAudience] = useState<PaybackAudience>('individuals');
	const [language, setLanguage] = useState(defaultLanguage);
	const [copied, setCopied] = useState(false);
	const canShare = useSyncExternalStore(
		subscribeToNothing,
		() => typeof navigator.share === 'function',
		() => false,
	);

	// Apostrophes and spaces are thousands separators, as in the amount field of the donation form
	const amount = parsePaybackAmount(amountText.replace(/['’\s]/g, ''));
	const link = amount === null ? null : buildPaybackLink({ language, currency, audience, amount, name });
	const audienceOptions = [
		{ value: 'individuals', label: t('individual') },
		{ value: 'companies', label: t('company') },
	] as const;

	const copyLink = (text: string) => {
		void navigator.clipboard.writeText(text).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
		});
	};

	return (
		<div className="flex flex-col gap-4">
			<Card padding="compact" elevation="flat">
				<div className="flex flex-col gap-6">
					<div className="flex flex-col gap-2">
						<Label htmlFor={amountId}>{t('amount')}</Label>
						<div className="flex items-center gap-2">
							<Input
								id={amountId}
								inputMode="numeric"
								autoComplete="off"
								placeholder="50"
								value={amountText}
								aria-invalid={amountText !== '' && amount === null}
								onChange={(event) => setAmountText(event.target.value)}
							/>
							<SegmentedToggle
								aria-label={t('currency')}
								value={currency}
								options={websiteCurrencies.map((value) => ({ value, label: value }))}
								onValueChange={(value) => setCurrency(websiteCurrencies.find((option) => option === value) ?? currency)}
							/>
						</div>
					</div>

					<div className="flex flex-col gap-2">
						<Label htmlFor={nameId}>{t('name')}</Label>
						<Input
							id={nameId}
							autoComplete="off"
							maxLength={PAYBACK_NAME_MAX_LENGTH}
							aria-invalid={name.trim() !== '' && toPaybackName(name) === null}
							placeholder={t('name-placeholder')}
							value={name}
							onChange={(event) => setName(event.target.value)}
						/>
					</div>

					<div className="flex flex-wrap gap-x-8 gap-y-6">
						<div className="flex flex-col gap-2">
							<Label asChild>
								<span>{t('audience')}</span>
							</Label>
							<SegmentedToggle
								aria-label={t('audience')}
								value={audience}
								options={audienceOptions}
								onValueChange={(value) =>
									setAudience(audienceOptions.find((option) => option.value === value)?.value ?? audience)
								}
							/>
						</div>
						<div className="flex flex-col gap-2">
							<Label asChild>
								<span>{t('language')}</span>
							</Label>
							<SegmentedToggle
								aria-label={t('language')}
								value={language}
								options={mainWebsiteLanguages.map((value) => ({ value, label: value.toUpperCase() }))}
								onValueChange={(value) => setLanguage(mainWebsiteLanguages.find((option) => option === value) ?? language)}
							/>
						</div>
					</div>
				</div>
			</Card>

			<Card padding="compact" elevation="flat">
				<div className="flex flex-col gap-4">
					<div className="flex flex-col gap-2">
						<Label htmlFor={linkId}>{t('link')}</Label>
						<Input
							id={linkId}
							readOnly
							value={link ?? ''}
							placeholder={t('link-missing')}
							onFocus={(event) => event.target.select()}
						/>
					</div>
					<div className="flex flex-col gap-2 sm:flex-row">
						<Button type="button" fullWidth disabled={!link} onClick={() => link && copyLink(link)}>
							{copied ? <Check aria-hidden /> : <Copy aria-hidden />}
							{copied ? t('copied') : t('copy')}
						</Button>
						{canShare ? (
							<Button
								type="button"
								variant="outline"
								fullWidth
								disabled={!link}
								onClick={() => link && void navigator.share({ url: link }).catch(() => undefined)}
							>
								<Share2 aria-hidden />
								{t('share')}
							</Button>
						) : null}
						{link ? (
							<Button variant="outline" fullWidth asChild>
								<a href={link} target="_blank" rel="noreferrer">
									<ExternalLink aria-hidden />
									{t('open')}
								</a>
							</Button>
						) : null}
					</div>
				</div>
			</Card>
		</div>
	);
};
