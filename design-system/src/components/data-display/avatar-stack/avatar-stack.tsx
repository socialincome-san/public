import { cva, type VariantProps } from 'class-variance-authority';
import NextLink from 'next/link';
import { Fragment } from 'react';
import { cn } from '../../../cn';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { Avatar, AvatarFallback, AvatarImage } from '../avatar/avatar';
import { getInitials } from '../avatar/get-initials';

export type AvatarStackPerson = {
	name: string;
	imageSrc?: string;
	// Links the avatar, e.g. to a profile. Kept out of the tab order unless the stack is `interactive`: the name next
	// to the stack should carry the link.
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
	// For a stack with no names next to it: a list of named faces whose links take keyboard focus
	interactive?: boolean;
};

export const AvatarStack = ({
	people,
	size = 'lg',
	ring = 'card',
	showNamesOnHover = false,
	interactive = false,
}: AvatarStackProps) => {
	// The ring only separates overlapping faces
	const ringClassName = people.length > 1 ? ringVariants({ size, ring }) : undefined;
	const faces = people.map((person) => {
		const avatar = (
			<Avatar size={size}>
				{person.imageSrc ? <AvatarImage src={person.imageSrc} alt="" /> : null}
				<AvatarFallback>{getInitials(person.name)}</AvatarFallback>
			</Avatar>
		);
		const face = person.href ? (
			<NextLink
				href={person.href}
				aria-label={interactive ? person.name : undefined}
				tabIndex={interactive ? undefined : -1}
				className={cn(
					ringClassName,
					// Raised while focused, or the next face would cover half of the focus ring
					interactive &&
						'focus-visible:ring-ring focus-visible:relative focus-visible:z-10 focus-visible:ring-2 focus-visible:outline-none',
				)}
			>
				{avatar}
			</NextLink>
		) : (
			// As an image the face is read out as the name alone, without the initials
			<span className={ringClassName} {...(interactive ? { role: 'img', 'aria-label': person.name } : {})}>
				{avatar}
			</span>
		);
		const faceWithName = showNamesOnHover ? (
			<Tooltip>
				<TooltipTrigger asChild hoverOnly>
					{face}
				</TooltipTrigger>
				<TooltipContent>{person.name}</TooltipContent>
			</Tooltip>
		) : (
			face
		);

		return interactive ? (
			<li key={person.name} className="flex">
				{faceWithName}
			</li>
		) : (
			<Fragment key={person.name}>{faceWithName}</Fragment>
		);
	});

	return interactive ? (
		<ul className="flex -space-x-2">{faces}</ul>
	) : (
		<span className="flex -space-x-2" aria-hidden="true">
			{faces}
		</span>
	);
};
