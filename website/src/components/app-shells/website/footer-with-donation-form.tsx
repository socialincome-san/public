'use client';

import { SiteFooter } from '@socialincome/design-system/navigation/site-footer/site-footer';
import { usePathname } from 'next/navigation';
import { type ComponentProps, type ReactNode, Suspense } from 'react';

type Props = Omit<ComponentProps<typeof SiteFooter>, 'aside'> & {
	donationForm: ReactNode;
	/** Path tails after `/{lang}/{currency}/`, such as `about` or `programs/foo`. */
	pathsWithoutDonationForm: string[];
};

// Account and survey pages share the website layout but are no place to ask for a donation
const SECTIONS_WITHOUT_DONATION_FORM = new Set(['dashboard', 'login', 'auth', 'survey']);

const showsDonationForm = (pathTail: string, pathsWithoutDonationForm: string[]) => {
	const [section, page] = pathTail.split('/');
	// A campaign page has its own form, which credits the donation to the campaign
	const isCampaignPage = section === 'campaigns' && page !== undefined;

	return !SECTIONS_WITHOUT_DONATION_FORM.has(section) && !isCampaignPage && !pathsWithoutDonationForm.includes(pathTail);
};

const FooterForPathname = ({ donationForm, pathsWithoutDonationForm, ...footerProps }: Props) => {
	// The Storyblok editor previews a page at `{page}/preview`, which must follow the page's own setting
	const pathTail = usePathname()
		.split('/')
		.slice(3)
		.filter((segment, index, segments) => !(segment === 'preview' && index === segments.length - 1))
		.join('/');

	return (
		<SiteFooter {...footerProps} aside={showsDonationForm(pathTail, pathsWithoutDonationForm) ? donationForm : undefined} />
	);
};

export const FooterWithDonationForm = ({ donationForm, pathsWithoutDonationForm, ...footerProps }: Props) => (
	// `usePathname()` keeps the footer out of the static shell, which shows the form like most pages do.
	<Suspense fallback={<SiteFooter {...footerProps} aside={donationForm} />}>
		<FooterForPathname {...footerProps} donationForm={donationForm} pathsWithoutDonationForm={pathsWithoutDonationForm} />
	</Suspense>
);
