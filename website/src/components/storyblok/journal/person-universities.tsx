import type { University } from '@/generated/storyblok/types/109655/storyblok-components';
import { Pill } from '@socialincome/design-system/data-display/pill/pill';
import { TermTooltip } from '@socialincome/design-system/overlays/term-tooltip/term-tooltip';
import type { ISbStoryData } from '@storyblok/js';
import { useTranslations } from 'next-intl';

type Props = {
	universities: ISbStoryData<University>[];
	volunteerCounts: Record<string, number>;
	overviewHref: string;
};

export const PersonUniversities = ({ universities, volunteerCounts, overviewHref }: Props) => {
	const t = useTranslations('website-journal');

	return (
		<div className="space-y-3">
			<p className="text-muted-foreground text-sm">
				<TermTooltip description={t('person.universities-info')}>{t('person.universities')}</TermTooltip>
			</p>
			<ul className="flex flex-wrap gap-3">
				{universities.map(({ uuid, content }) => {
					const count = volunteerCounts[uuid];

					return (
						<li key={uuid} className="flex max-w-full">
							<Pill
								title={content.name}
								media={{ kind: 'logo', src: content.logoIcon?.filename ?? undefined }}
								subline={count === undefined ? undefined : t('person.university-volunteers', { count })}
								href={overviewHref}
								wrap
							/>
						</li>
					);
				})}
			</ul>
		</div>
	);
};
