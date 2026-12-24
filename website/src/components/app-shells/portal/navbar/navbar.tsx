'use client';

import { useNavbarLinks } from '@/components/app-shells/portal/navbar/hooks/use-navbar-links';
import { useLogout } from '@/components/app-shells/use-logout';
import { CreateProgramModal } from '@/components/create-program-wizard/create-program-modal';
import type { Session } from '@/modules/auth/auth.types';
import type { UserSession } from '@/modules/users/user.types';
import { PortalNavbar } from '@socialincome/design-system/navigation/portal-navbar/portal-navbar';
import { usePathname } from 'next/navigation';

type NavbarProps = {
	sessions: Session[];
};

export const Navbar = ({ sessions }: NavbarProps) => {
	const pathname = usePathname();
	const { logout } = useLogout();
	const { links, isProgramsActive, userMenuNavLinks } = useNavbarLinks(sessions, pathname);
	const user = sessions.find((s): s is UserSession => s.type === 'user');

	if (!user) {
		return null;
	}

	// The dialog sits beside the navbar, not in the Programs menu, so closing the menu does not close it
	return (
		<CreateProgramModal
			isAuthenticated
			trigger={({ open }) => (
				<PortalNavbar
					homeHref="/portal"
					homeLabel="Portal home"
					menuLabel="Menu"
					links={links}
					programMenu={{
						label: 'Programs',
						active: isProgramsActive,
						programs: user.programs.map(({ id, name }) => ({ href: `/portal/programs/${id}/overview`, label: name })),
						emptyLabel: 'No programs',
						allProgramsHref: '/portal',
						allProgramsLabel: 'Show all programs',
						createProgramLabel: 'Create new program',
						onCreateProgram: open,
					}}
					userMenu={{
						name: [user.firstName, user.lastName].join(' '),
						initials: `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`,
						subtitle: user.activeOrganization?.name ?? 'No active organization',
						links: userMenuNavLinks,
						signOutLabel: 'Sign out',
						onSignOut: () => void logout(),
					}}
				/>
			)}
		/>
	);
};
