import type { University } from '@/generated/storyblok/types/109655/storyblok-components';
import { PartnershipBadge } from '@socialincome/design-system/data-display/partnership-badge/partnership-badge';
import type { ISbStoryData } from '@storyblok/js';
import { useTranslations } from 'next-intl';

type Props = {
	universities: ISbStoryData<University>[];
	volunteerCounts: Record<string, number>;
};

export const PersonUniversities = ({ universities, volunteerCounts }: Props) => {
	const t = useTranslations('website-journal');

	return (
		<div className="space-y-3">
			<p className="text-muted-foreground text-sm">{t('person.universities')}</p>
			<ul className="flex flex-wrap gap-2">
				{universities.map(({ uuid, content }) => {
					const count = volunteerCounts[uuid];

					return (
						<li key={uuid}>
							<PartnershipBadge
								name={content.name}
								logoSrc={content.logoIcon?.filename ?? undefined}
								count={count}
								countLabel={count === undefined ? undefined : t('person.university-volunteers', { count })}
								wrap
							/>
						</li>
					);
				})}
			</ul>
		</div>
	);
};
