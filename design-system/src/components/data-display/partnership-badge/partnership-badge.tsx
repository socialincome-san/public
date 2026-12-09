import Image from 'next/image';
import Link from 'next/link';

type PartnershipBadgeProps = {
	name: string;
	// Without a link the badge is plain text
	href?: string;
	logoSrc?: string;
	logoAlt?: string;
};

const badgeClassName =
	'border-border bg-muted inline-flex h-12 shrink-0 items-center gap-2.5 rounded-full border py-0 pr-4 pl-3 shadow-sm';

export const PartnershipBadge = ({ name, href, logoSrc, logoAlt }: PartnershipBadgeProps) => {
	const accessibleLogoAlt = logoAlt?.trim().length ? logoAlt.trim() : `${name} logo`;
	const content = (
		<>
			{logoSrc && (
				<span className="flex size-8 shrink-0 items-center justify-center">
					<Image src={logoSrc} alt={accessibleLogoAlt} width={24} height={24} className="size-6 object-contain" />
				</span>
			)}
			<span className="text-foreground text-sm leading-5 font-medium whitespace-nowrap">{name}</span>
		</>
	);

	return href ? (
		<Link href={href} target="_blank" rel="noopener noreferrer" className={badgeClassName}>
			{content}
		</Link>
	) : (
		<span className={badgeClassName}>{content}</span>
	);
};
