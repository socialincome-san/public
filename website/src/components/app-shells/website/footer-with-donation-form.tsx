'use client';

import { SiteFooter } from '@socialincome/design-system/navigation/site-footer/site-footer';
import { usePathname } from 'next/navigation';
import { type ComponentProps, type ReactNode, Suspense } from 'react';

type Props = Omit<ComponentProps<typeof SiteFooter>, 'aside'> & {
	donationForm: ReactNode;
	/** Path tails after `/{lang}/{currency}/`, such as `about` or `programs/foo`. */
	pathsWithoutDonationForm: string[];
};

const FooterForPathname = ({ donationForm, pathsWithoutDonationForm, ...footerProps }: Props) => {
	const pathTail = usePathname().split('/').slice(3).join('/');

	return <SiteFooter {...footerProps} aside={pathsWithoutDonationForm.includes(pathTail) ? undefined : donationForm} />;
};

export const FooterWithDonationForm = ({ donationForm, pathsWithoutDonationForm, ...footerProps }: Props) => (
	// `usePathname()` keeps the footer out of the static shell, which shows the form like most pages do.
	<Suspense fallback={<SiteFooter {...footerProps} aside={donationForm} />}>
		<FooterForPathname {...footerProps} donationForm={donationForm} pathsWithoutDonationForm={pathsWithoutDonationForm} />
	</Suspense>
);
