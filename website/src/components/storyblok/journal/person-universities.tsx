import type { University } from '@/generated/storyblok/types/109655/storyblok-components';
import { PartnershipBadge } from '@socialincome/design-system/data-display/partnership-badge/partnership-badge';
import type { ISbStoryData } from '@storyblok/js';

type Props = {
	label: string;
	universities: ISbStoryData<University>[];
};

export const PersonUniversities = ({ label, universities }: Props) => (
	<ul aria-label={label} className="flex flex-wrap gap-2">
		{universities.map(({ uuid, content }) => {
			const shortName = content.shortName?.trim() ?? '';

			return (
				<li key={uuid}>
					<PartnershipBadge
						name={shortName || content.name}
						href={content.url?.url}
						logoSrc={content.logo?.filename ?? undefined}
						// Next to a short name the logo carries the full name
						logoAlt={shortName ? content.name : undefined}
					/>
				</li>
			);
		})}
	</ul>
);
