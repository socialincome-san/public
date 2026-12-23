import { RichTextLink } from '@/components/storyblok/rich-text/rich-text-link';
import { getBioSegments, splitFirstSentence, type BioSegment } from '@/lib/storyblok/person-bio';
import { LeadSection } from '@socialincome/design-system/layout/lead-section/lead-section';
import type { ReactNode } from 'react';

type Props = {
	label: string;
	// The bio field of a person: rich text limited to links, or the plain string of older stories
	bio: unknown;
	// Shown below the bio, or on its own when there is no bio
	footer?: ReactNode;
};

// Keyed by where a segment starts in the text, which is unique and stable
const renderSegments = (segments: BioSegment[]) =>
	segments
		.reduce<{ segment: BioSegment; start: number }[]>(
			(placed, segment) => [
				...placed,
				{ segment, start: placed.reduce((length, { segment: previous }) => length + previous.text.length, 0) },
			],
			[],
		)
		.map(({ segment, start }) =>
			segment.href ? (
				<RichTextLink key={start} href={segment.href} variant="plain">
					{segment.text}
				</RichTextLink>
			) : (
				segment.text
			),
		);

export const PersonBio = ({ label, bio, footer }: Props) => {
	const { lead, rest } = splitFirstSentence(getBioSegments(bio));
	if (lead.length === 0) {
		return footer ?? null;
	}

	return (
		<LeadSection label={label} rest={rest.length > 0 ? renderSegments(rest) : undefined} footer={footer}>
			{renderSegments(lead)}
		</LeadSection>
	);
};
