'use client';

import { type SiteMenuEntry } from '@socialincome/design-system/navigation/site-header/site-header';
import { SiteMenuDesktop } from '@socialincome/design-system/navigation/site-header/site-menu-desktop';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';

const WithCurrentPage = ({ entries }: { entries: SiteMenuEntry[] }) => (
	<SiteMenuDesktop entries={entries} currentHref={usePathname()} />
);

// The pathname is unknown while prerendering dynamic routes, so the static shell renders the menu without it
export const MenuDesktop = ({ entries }: { entries: SiteMenuEntry[] }) => (
	<Suspense fallback={<SiteMenuDesktop entries={entries} />}>
		<WithCurrentPage entries={entries} />
	</Suspense>
);
