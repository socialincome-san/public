import { toSdgGoals } from '@/components/sdg/sdg.utils';
import { cn } from '@socialincome/design-system/cn';
import { SdgBadge, type SdgGoal } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@socialincome/design-system/overlays/tool-tip/tool-tip';
import { InfoIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

type Props = {
	values?: (number | string)[];
	label: string;
	layout?: 'stacked' | 'row';
	// Links each goal to its page; leave out inside a link, such as a card
	getHref?: (goal: SdgGoal) => string;
};

export const FocusSdgs = async ({ values = [], label, layout = 'stacked', getHref }: Props) => {
	const t = await getTranslations('website-sdg');
	const sdgs = toSdgGoals(values).map((goal) => ({
		goal,
		label: t('label', { goal, title: t(`goals.${goal}.title`) }),
	}));
	const badges = (
		// Stacked next to stats, the badge row is as tall as their text-2xl numbers so the labels line up
		<div className={cn('flex flex-wrap items-center gap-1', layout === 'stacked' ? 'min-h-8' : 'min-h-7')}>
			{sdgs.length > 0 ? (
				sdgs.map((sdg) =>
					getHref ? (
						<SdgBadge key={sdg.goal} goal={sdg.goal} size="sm" label={sdg.label} href={getHref(sdg.goal)} />
					) : (
						<SdgBadge key={sdg.goal} goal={sdg.goal} size="sm" label={sdg.label} />
					),
				)
			) : (
				<span className="text-muted-foreground text-2xl font-semibold" aria-hidden>
					-
				</span>
			)}
		</div>
	);
	const labelWithTooltip = (
		<div className="text-muted-foreground flex items-center gap-1 text-sm font-medium">
			<span>{label}</span>
			{sdgs.length > 0 ? (
				<Tooltip>
					<TooltipTrigger asChild>
						<button
							type="button"
							className="text-muted-foreground hover:text-foreground pointer-events-auto relative z-10 inline-flex"
							aria-label={`${label} information`}
						>
							<InfoIcon className="size-3" aria-hidden />
						</button>
					</TooltipTrigger>
					<TooltipContent sideOffset={8}>
						<ul>
							{sdgs.map((sdg) => (
								<li key={sdg.goal}>{sdg.label}</li>
							))}
						</ul>
					</TooltipContent>
				</Tooltip>
			) : null}
		</div>
	);

	return (
		<div
			className={layout === 'stacked' ? 'flex flex-col gap-0' : 'grid gap-3 py-4 sm:grid-cols-[140px_1fr] sm:items-center'}
		>
			{layout === 'stacked' ? (
				<>
					{badges}
					{labelWithTooltip}
				</>
			) : (
				<>
					{labelWithTooltip}
					{badges}
				</>
			)}
		</div>
	);
};
