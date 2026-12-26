import { toSdgGoals } from '@/components/sdg/sdg.utils';
import { cn } from '@socialincome/design-system/cn';
import { SdgBadge, type SdgGoal } from '@socialincome/design-system/data-display/sdg-badge/sdg-badge';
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
		// Stacked next to stats, the badge row is as tall as their text-2xl numbers so the labels line up. Inside a card
		// that is a link, only the badges take the pointer, for their tooltips
		<div
			className={cn(
				'pointer-events-auto flex w-fit flex-wrap items-center gap-1',
				layout === 'stacked' ? 'min-h-8' : 'min-h-7',
			)}
		>
			{sdgs.length > 0 ? (
				sdgs.map((sdg) =>
					getHref ? (
						<SdgBadge key={sdg.goal} goal={sdg.goal} size="sm" label={sdg.label} href={getHref(sdg.goal)} tooltip />
					) : (
						<SdgBadge key={sdg.goal} goal={sdg.goal} size="sm" label={sdg.label} tooltip />
					),
				)
			) : (
				<span className="text-muted-foreground text-2xl font-semibold" aria-hidden>
					-
				</span>
			)}
		</div>
	);
	const labelText = <div className="text-muted-foreground text-sm font-medium">{label}</div>;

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
