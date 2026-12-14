import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FooterWithDonationForm } from './footer-with-donation-form';

let mockPathname = '/en/chf';

jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }));
jest.mock('@socialincome/design-system/navigation/site-footer/site-footer', () => ({
	SiteFooter: ({ aside }: { aside?: ReactNode }) => <footer>{aside}</footer>,
}));

const showsForm = (pathname: string, pathsWithoutDonationForm: string[] = []) => {
	mockPathname = pathname;

	return renderToStaticMarkup(
		<FooterWithDonationForm
			groups={[]}
			legal={null}
			donationForm={<form />}
			pathsWithoutDonationForm={pathsWithoutDonationForm}
		/>,
	).includes('<form>');
};

describe('FooterWithDonationForm', () => {
	test.each(['/en/chf', '/de/chf/about', '/en/usd/campaigns', '/en/usd/campaigns/preview', '/fr/eur/programs/core'])(
		'shows the donation form on %s',
		(pathname) => {
			expect(showsForm(pathname)).toBe(true);
		},
	);

	test.each([
		'/en/chf/dashboard',
		'/en/chf/dashboard/contributions',
		'/en/chf/login',
		'/en/chf/auth/finish-login',
		'/en/chf/survey/abc',
		'/en/chf/campaigns/help-aminata',
		'/en/chf/campaigns/help-aminata/preview',
	])('hides the donation form on %s', (pathname) => {
		expect(showsForm(pathname)).toBe(false);
	});

	test('hides the donation form on pages editors chose in Storyblok', () => {
		expect(showsForm('/de/chf/about', ['about'])).toBe(false);
		expect(showsForm('/de/chf/about/team', ['about'])).toBe(true);
	});

	test('follows the page setting in the Storyblok preview', () => {
		expect(showsForm('/en/chf/partnerships/preview', ['partnerships'])).toBe(false);
		expect(showsForm('/en/chf/preview', [''])).toBe(false);
		expect(showsForm('/en/chf/about/preview', ['partnerships'])).toBe(true);
	});
});
