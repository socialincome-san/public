'use client';

import { DonateNavButton } from '@/components/app-shells/website/navbar/donate-nav-button';
import { AccountSlot, SignedOutSlot } from '@/components/app-shells/website/navbar/session-slots';
import { type Scope } from '@/components/app-shells/website/navbar/utils';
import { getWebsiteBasePath, WebsiteLanguage, type WebsiteCurrency } from '@/lib/i18n/utils';
import type { Session } from '@/modules/auth/auth.types';
import { type SiteMenuEntry } from '@socialincome/design-system/navigation/site-header/site-header';
import { SiteMenuMobile } from '@socialincome/design-system/navigation/site-header/site-menu-mobile';
import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { Fragment, Suspense, type ReactNode } from 'react';

type Props = {
	sessions: Promise<Session[]>;
	scope: Scope;
	menuEntries: SiteMenuEntry[];
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	localeSwitcher: ReactNode;
};

// Remounts the menu on navigation so it closes, and tells it which page is current
const WithPathname = ({ render }: { render: (pathname: string) => ReactNode }) => {
	const pathname = usePathname();

	return <Fragment key={pathname}>{render(pathname)}</Fragment>;
};

export const MenuMobile = ({ sessions, scope, menuEntries, lang, currency, localeSwitcher }: Props) => {
	const t = useTranslations('website-common');
	const tDonate = useTranslations('website-donate');
	const renderMenu = (currentHref?: string) => (
		<SiteMenuMobile
			entries={menuEntries}
			currentHref={currentHref}
			homeHref={getWebsiteBasePath(lang, currency)}
			labels={{
				openMenu: t('menu.open'),
				closeMenu: t('menu.close'),
				title: t('menu.title'),
				back: t('menu.back'),
				homeLink: t('logo.home-link-aria'),
			}}
			renderDonateAction={(closeMenu) => (
				<SignedOutSlot sessions={sessions} scope={scope}>
					<DonateNavButton label={tDonate('donation-form.donate-now')} onClick={closeMenu} />
				</SignedOutSlot>
			)}
			footerControls={
				<>
					{localeSwitcher}
					<AccountSlot sessions={sessions} scope={scope} loginVariant="outline" />
				</>
			}
		/>
	);

	// The pathname is unknown while prerendering dynamic routes, so the static shell renders the menu without it
	return (
		<Suspense fallback={renderMenu()}>
			<WithPathname render={renderMenu} />
		</Suspense>
	);
};
