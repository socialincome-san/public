import { getSdgPath, toSdgGoals } from '@/components/sdg/sdg.utils';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { cn } from '@socialincome/design-system/cn';
import { SdgBadge } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@socialincome/design-system/overlays/tool-tip/tool-tip';
import { getTranslations } from 'next-intl/server';

type Props = {
	values?: (number | string)[];
	label: string;
	layout?: 'stacked' | 'row';
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const FocusSdgs = async ({ values = [], label, layout = 'stacked', lang, currency }: Props) => {
	const t = await getTranslations('website-sdg');
	const sdgs = toSdgGoals(values).map((goal) => ({
		goal,
		label: t('label', { goal, title: t(`goals.${goal}.title`) }),
	}));
	const badges = (
		// Stacked next to stats, the badge row is as tall as their text-2xl numbers so the labels line up. Inside a card
		// that is a link, only the badges and the label take the pointer, for their links and tooltips
		<div
			className={cn(
				'pointer-events-auto flex w-fit flex-wrap items-center gap-1',
				layout === 'stacked' ? 'min-h-8' : 'min-h-7',
			)}
		>
			{sdgs.length > 0 ? (
				sdgs.map((sdg) => (
					<SdgBadge
						key={sdg.goal}
						goal={sdg.goal}
						size="sm"
						label={sdg.label}
						href={getSdgPath(lang, currency, sdg.goal)}
						tooltip
					/>
				))
			) : (
				<span className="text-muted-foreground text-2xl font-semibold" aria-hidden>
					-
				</span>
			)}
		</div>
	);
	const labelText = (
		<div className="text-muted-foreground text-sm font-medium">
			{sdgs.length > 0 ? (
				<Tooltip>
					<TooltipTrigger asChild>
						<button
							type="button"
							className="decoration-muted-foreground/60 hover:text-foreground focus-visible:outline-foreground pointer-events-auto cursor-help rounded-xs underline decoration-dotted underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
						>
							{label}
						</button>
					</TooltipTrigger>
					<TooltipContent>{t('badges-hint')}</TooltipContent>
				</Tooltip>
			) : (
				label
			)}
		</div>
	);

	return (
		<div
			className={layout === 'stacked' ? 'flex flex-col gap-0' : 'grid gap-3 py-4 sm:grid-cols-[140px_1fr] sm:items-center'}
		>
			{layout === 'stacked' ? (
				<>
					{badges}
					{labelText}
				</>
			) : (
				<>
					{labelText}
					{badges}
				</>
			)}
		</div>
	);
};
