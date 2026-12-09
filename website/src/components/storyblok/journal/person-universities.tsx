import type { University } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency } from '@/lib/i18n/utils';
import { resolveStoryblokLink } from '@/lib/storyblok/storyblok-utils';
import { PartnershipBadge } from '@socialincome/design-system/data-display/partnership-badge/partnership-badge';
import type { ISbStoryData } from '@storyblok/js';

type Props = {
	label: string;
	universities: ISbStoryData<University>[];
	externalLinkLabel: string;
	lang: string;
	currency: WebsiteCurrency;
};

const getUniversityHref = (link: University['url'], lang: string, currency: WebsiteCurrency) => {
	if (link?.linktype === 'story') {
		const href = resolveStoryblokLink(link, lang, currency);

		return href === '#' ? undefined : href;
	}
	const url = link?.url.trim() ?? '';
	if (!url) {
		return undefined;
	}

	// An address typed without a protocol would otherwise link to a page of this website
	return /^https?:\/\//i.test(url) ? url : `https://${url.replace(/^\/+/, '')}`;
};

export const PersonUniversities = ({ label, universities, externalLinkLabel, lang, currency }: Props) => (
	<ul aria-label={label} className="flex flex-wrap gap-2">
		{universities.map(({ uuid, content }) => {
			const shortName = content.shortName?.trim() ?? '';

			return (
				<li key={uuid}>
					<PartnershipBadge
						name={shortName || content.name}
						title={shortName ? content.name : undefined}
						href={getUniversityHref(content.url, lang, currency)}
						logoSrc={content.logo?.filename ?? undefined}
						externalLinkLabel={externalLinkLabel}
					/>
				</li>
			);
		})}
	</ul>
);
