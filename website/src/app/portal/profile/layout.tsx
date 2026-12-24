import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { TabNavigation } from '@/components/tab-navigation';
import { Card } from '@socialincome/design-system/data-display/card/card';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';

import { getTranslations } from 'next-intl/server';
import { ReactNode } from 'react';

type ProfileLayoutProps = {
	children: ReactNode;
};

export default async function ProfileLayout({ children }: ProfileLayoutProps) {
	const t = await getTranslations('website-common');

	const breadcrumbLinks = [
		{ href: '/portal', label: t('breadcrumb.home') },
		{ href: '/portal/profile/account', label: 'Profile' },
	];

	const sections = [
		{ href: '/portal/profile/account', label: 'Account' },
		{ href: '/portal/profile/organization', label: 'Organization' },
	];

	return (
		<>
			<Breadcrumb links={breadcrumbLinks} />
			<BlockWrapper marginTop="none" marginBottom="none">
				<h1 className="py-8 text-5xl">Profile</h1>
				<TabNavigation sections={sections} />

				<Card>{children}</Card>
			</BlockWrapper>
		</>
	);
}
