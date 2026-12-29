import { cva, type VariantProps } from 'class-variance-authority';
import NextLink from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { cn } from '../../../cn';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { Avatar, AvatarFallback, AvatarImage } from '../avatar/avatar';
import { getInitials } from '../avatar/get-initials';

export type AvatarStackPerson = {
	name: string;
	imageSrc?: string;
	// Stands before the name that `showNamesOnHover` shows, e.g. a crown for a winner
	nameIcon?: ReactNode;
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
		// The color of the surface behind the stack; `none` for faces on a photo, where a line would not blend in
		ring: {
			card: 'ring-card',
			foreground: 'ring-foreground',
			none: '',
		},
	},
});

type AvatarStackProps = VariantProps<typeof ringVariants> & {
	people: AvatarStackPerson[];
	// People beyond the faces shown, as a last circle that reads "+8"
	moreCount?: number;
	// Shown while the pointer is on that circle, e.g. "Show all 11 people"
	moreLabel?: string;
	// Shows each person's name while the pointer is on their face, which lifts a little
	showNamesOnHover?: boolean;
	// For a stack with no names next to it: a list of named faces whose links take keyboard focus
	interactive?: boolean;
};

export const AvatarStack = ({
	people,
	moreCount = 0,
	moreLabel,
	size = 'lg',
	ring = 'card',
	showNamesOnHover = false,
	interactive = false,
}: AvatarStackProps) => {
	// The ring only separates overlapping faces
	const ringClassName =
		ring !== 'none' && people.length + (moreCount > 0 ? 1 : 0) > 1 ? ringVariants({ size, ring }) : undefined;
	// Raised, or the next face would cover the lifted one
	const liftClassName =
		'relative transition-transform duration-200 hover:z-10 motion-safe:hover:-translate-y-1 motion-reduce:transition-none';
	const faceClassName = cn(ringClassName, showNamesOnHover && liftClassName);
	const faces = people.map((person, index) => {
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
					faceClassName,
					// Raised while focused, or the next face would cover half of the focus ring
					interactive &&
						'focus-visible:ring-ring focus-visible:relative focus-visible:z-10 focus-visible:ring-2 focus-visible:outline-none',
				)}
			>
				{avatar}
			</NextLink>
		) : (
			// As an image the face is read out as the name alone, without the initials
			<span className={faceClassName} {...(interactive ? { role: 'img', 'aria-label': person.name } : {})}>
				{avatar}
			</span>
		);
		const faceWithName = showNamesOnHover ? (
			<Tooltip>
				<TooltipTrigger asChild hoverOnly>
					{face}
				</TooltipTrigger>
				<TooltipContent>
					{person.nameIcon ? (
						<span className="flex items-center gap-1.5 [&_svg]:size-3.5">
							{person.nameIcon}
							{person.name}
						</span>
					) : (
						person.name
					)}
				</TooltipContent>
			</Tooltip>
		) : (
			face
		);

		// Two people can share a name; the position keeps their keys apart
		const key = `${index} ${person.name}`;

		return interactive ? (
			<li key={key} className="flex">
				{faceWithName}
			</li>
		) : (
			<Fragment key={key}>{faceWithName}</Fragment>
		);
	});
	const moreCircle =
		moreCount > 0 ? (
			<span className={cn(ringClassName, 'relative', moreLabel && liftClassName)}>
				<Avatar size={size}>
					<AvatarFallback tone="muted">+{moreCount}</AvatarFallback>
				</Avatar>
			</span>
		) : null;
	const more =
		moreCircle && moreLabel ? (
			<Tooltip>
				<TooltipTrigger asChild hoverOnly>
					{moreCircle}
				</TooltipTrigger>
				<TooltipContent>{moreLabel}</TooltipContent>
			</Tooltip>
		) : (
			moreCircle
		);

	return interactive ? (
		<ul className="flex -space-x-2">
			{faces}
			{more ? <li className="flex">{more}</li> : null}
		</ul>
	) : (
		<span className="flex -space-x-2" aria-hidden="true">
			{faces}
			{more}
		</span>
	);
};
