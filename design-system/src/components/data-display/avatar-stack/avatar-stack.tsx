import { cva, type VariantProps } from 'class-variance-authority';
import NextLink from 'next/link';
import { Fragment } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { Avatar, AvatarFallback, AvatarImage } from '../avatar/avatar';
import { getInitials } from '../avatar/get-initials';

export type AvatarStackPerson = {
	name: string;
	imageSrc?: string;
	// Links the avatar, e.g. to a profile. Kept out of the tab order: the name next to the stack should carry the link.
	href?: string;
};

const ringVariants = cva('rounded-full', {
	variants: {
		size: {
			xs: 'ring-2',
			sm: 'ring-2',
			default: 'ring-2',
			lg: 'ring-2',
			xl: 'ring-3',
		},
		// The color of the surface behind the stack
		ring: {
			card: 'ring-card',
			foreground: 'ring-foreground',
		},
	},
});

type AvatarStackProps = VariantProps<typeof ringVariants> & {
	people: AvatarStackPerson[];
	// Shows each person's name while the pointer is on their face
	showNamesOnHover?: boolean;
};

export const AvatarStack = ({ people, size = 'lg', ring = 'card', showNamesOnHover = false }: AvatarStackProps) => {
	// The ring only separates overlapping faces
	const ringClassName = people.length > 1 ? ringVariants({ size, ring }) : undefined;

	return (
		<span className="flex -space-x-2" aria-hidden="true">
			{people.map((person) => {
				const avatar = (
					<Avatar size={size}>
						{person.imageSrc ? <AvatarImage src={person.imageSrc} alt="" /> : null}
						<AvatarFallback>{getInitials(person.name)}</AvatarFallback>
					</Avatar>
				);
				const face = person.href ? (
					<NextLink href={person.href} tabIndex={-1} className={ringClassName}>
						{avatar}
					</NextLink>
				) : (
					<span className={ringClassName}>{avatar}</span>
				);

				return showNamesOnHover ? (
					<Tooltip key={person.name}>
						<TooltipTrigger asChild hoverOnly>
							{face}
						</TooltipTrigger>
						<TooltipContent>{person.name}</TooltipContent>
					</Tooltip>
				) : (
					<Fragment key={person.name}>{face}</Fragment>
				);
			})}
		</span>
	);
};
