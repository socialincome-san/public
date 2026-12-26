import { CountryBadge } from '@/components/badges/country-badge';
import { Breadcrumb } from '@/components/breadcrumb/breadcrumb';
import { TabNavigation } from '@/components/tab-navigation';
import { ProgramPermission } from '@/generated/prisma/enums';
import { getProgramWallet } from '@/modules/programs/program.service';
import { requireSession } from '@/server/session';
import { Button } from '@socialincome/design-system/actions/button/button';
import { FallbackPage } from '@socialincome/design-system/feedback/fallback-page/fallback-page';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { ReactNode } from 'react';
import { ProgramSettingsDialog } from './components/program-settings-dialog';

type ProgramLayoutProps = {
	children: ReactNode;
	params: Promise<{ programId: string }>;
};

export default async function ProgramLayout({ children, params }: ProgramLayoutProps) {
	const { programId } = await params;
	const user = await requireSession('user');

	const result = await getProgramWallet(user.id, programId);

	if (!result.success) {
		// Mostly someone working in the wrong organization, as a program is only reachable through the active one.
		// The service does not tell that apart from a failed lookup, so the wording stays open
		return (
			<FallbackPage
				eyebrow="Program unavailable"
				title="This program could not be loaded"
				description="It may belong to a different organization than the one you are currently working in. If so, switch your active organization to the one that runs this program and open it again. Otherwise, please try again in a moment."
			>
				<Button asChild>
					<Link href="/portal/profile/account">Switch organization</Link>
				</Button>
				<Button asChild variant="outline">
					<Link href="/portal">Back to the portal</Link>
				</Button>
			</FallbackPage>
		);
	}

	const { programName, country } = result.data;
	const t = await getTranslations('website-common');

	const sections = [
		{ href: `/portal/programs/${programId}/overview`, label: t('program-detail-page.tab-overview') },
		{ href: `/portal/programs/${programId}/recipients`, label: t('program-detail-page.tab-recipients') },
		{ href: `/portal/programs/${programId}/finances`, label: t('program-detail-page.tab-finances') },
		{ href: `/portal/programs/${programId}/fundraising`, label: t('program-detail-page.tab-fundraising') },
		{ href: `/portal/programs/${programId}/surveys`, label: t('program-detail-page.tab-surveys') },
	];

	const breadcrumbLinks = [
		{ href: '/', label: 'Website' },
		{ href: '/portal', label: 'Portal' },
		{ href: `/portal/programs/${programId}/recipients`, label: programName },
	];

	return (
		<>
			<Breadcrumb links={breadcrumbLinks} />
			<BlockWrapper marginTop="none" marginBottom="none">
				<div className="flex flex-wrap items-center gap-4 md:flex-row md:items-center">
					<h1 className="py-8 text-5xl">{programName}</h1>

					<CountryBadge country={country} />

					<div className="ml-auto">
						<ProgramSettingsDialog programId={programId} readOnly={result.data.permission === ProgramPermission.owner} />
					</div>
				</div>
				<TabNavigation sections={sections} />
			</BlockWrapper>

			{children}
		</>
	);
}
