import { Pill } from '../pill/pill';

type PersonPillImage = {
	src: string;
	alt: string;
};

type PersonPillProps = {
	firstName: string;
	lastName?: string;
	// Second line, already formatted
	subline?: string;
	// Stays visible when the subline is cut off, e.g. "+4"
	sublineSuffix?: string;
	// Read by screen readers instead of subline and suffix, e.g. "Technology Circle and 4 more circles"
	sublineLabel?: string;
	image?: PersonPillImage | null;
	href?: string;
};

export const PersonPill = ({ firstName, lastName, image, ...props }: PersonPillProps) => (
	<Pill
		{...props}
		title={lastName ? `${firstName} ${lastName}` : firstName}
		media={{
			kind: 'portrait',
			src: image?.src,
			initials: `${firstName.trim().charAt(0)}${lastName?.trim().charAt(0) ?? ''}`.toUpperCase(),
		}}
	/>
);
