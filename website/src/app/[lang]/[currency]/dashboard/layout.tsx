import type { DefaultLayoutProps } from '@/app/[lang]/[currency]';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { TabNavigation } from '@/components/tab-navigation';
import { getWebsiteBasePath, toWebsiteCurrency } from '@/lib/i18n/utils';
import { requireSessions } from '@/server/session';
import { Card } from '@socialincome/design-system/data-display/card/card';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import type { PropsWithChildren } from 'react';

export const metadata: Metadata = {
	robots: { index: false, follow: false },
};

export default async function Layout({ children, params }: PropsWithChildren<DefaultLayoutProps>) {
	const { lang, currency } = await params;
	const basePath = getWebsiteBasePath(lang, toWebsiteCurrency(currency));
	await requireSessions('contributor', `${basePath}/login`);

	const [t, tCommon] = await Promise.all([getTranslations('website-me'), getTranslations('website-common')]);

	const sections = [
		{ href: `${basePath}/dashboard/subscriptions`, label: t('sections.contributions.subscriptions') },
		{ href: `${basePath}/dashboard/contributions`, label: t('sections.contributions.payments') },
		{
			href: `${basePath}/dashboard/donation-certificates`,
			label: t('sections.contributions.donation-certificates-long'),
		},
		{ href: `${basePath}/dashboard/campaigns`, label: t('sections.campaigns') },
		{ href: `${basePath}/dashboard/profile`, label: t('profile.link') },
		{ href: `${basePath}/dashboard/email-preferences`, label: t('sections.email-preferences') },
	];

	const breadcrumbLinks = [
		{ href: basePath, label: tCommon('breadcrumb.home') },
		{ href: `${basePath}/dashboard`, label: t('breadcrumb.dashboard') },
	];

	return (
		<div className="w-site-width max-w-content mx-auto flex-1 pb-8">
			<h1 className="sr-only" data-testid="welcome-message-dashboard">
				{t('title.dashboard')}
			</h1>
			<Breadcrumb links={breadcrumbLinks} />
			<TabNavigation sections={sections} />
			<Card>{children}</Card>
		</div>
	);
}
