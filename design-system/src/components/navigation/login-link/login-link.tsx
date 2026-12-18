import { UserRound } from 'lucide-react';
import NextLink from 'next/link';
import { Button } from '../../actions/button/button';

type LoginLinkProps = {
	href: string;
	label: string;
	// outline matches the language switcher in the mobile menu, where it becomes a round icon button on phones
	variant?: 'nav' | 'outline';
};

// Shown on every page, so prefetching would request the dynamic login route for every visitor
export const LoginLink = ({ href, label, variant = 'nav' }: LoginLinkProps) => (
	<Button asChild variant={variant} size={variant === 'nav' ? 'nav' : 'md-icon-on-phone'}>
		<NextLink href={href} prefetch={false} data-testid="login-button">
			{/* The site header leaves the icon out while long menu labels leave it short of room */}
			<UserRound data-header-extra />
			{/* On phones only the icon shows, so the mobile menu's bottom bar fits next to the donate button and the
			    language switcher; screen readers still get the label */}
			<span className="max-sm:sr-only">{label}</span>
		</NextLink>
	</Button>
);
