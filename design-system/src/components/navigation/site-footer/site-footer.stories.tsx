import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { SiteFooter, SiteFooterButton } from './site-footer';

const meta = {
	title: 'Navigation/SiteFooter',
	component: SiteFooter,
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
	},
} satisfies Meta<typeof SiteFooter>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: {
		groups: [
			{
				id: 'about',
				label: 'About',
				links: [
					{ id: 'team', label: 'Team', href: '/en/usd/about-us/team' },
					{ id: 'finances', label: 'Finances', href: '/en/usd/about-us/finances' },
					{ id: 'faq', label: 'FAQ', href: '/en/usd/faq' },
				],
			},
			{
				id: 'contact',
				label: 'Contact',
				links: [
					{ id: 'newsletter', label: 'Newsletter', href: '/en/usd/newsletter', icon: 'newsletter' },
					{ id: 'contact', label: 'Contact', href: '/en/usd/contact', icon: 'contact' },
				],
			},
			{
				id: 'social',
				label: 'Follow us',
				links: [
					{ id: 'instagram', label: 'Instagram', href: 'https://instagram.com', newTab: true, icon: 'instagram' },
					{ id: 'linkedin', label: 'LinkedIn', href: 'https://linkedin.com', newTab: true, icon: 'linkedin' },
					{
						id: 'github',
						label: 'GitHub',
						href: 'https://github.com/socialincome-san/public',
						newTab: true,
						icon: 'github',
					},
					{
						id: 'stripe',
						label: 'Stripe',
						href: 'https://profile.stripe.com/@socialincome',
						newTab: true,
						icon: 'stripe',
					},
				],
			},
			{
				id: 'apps',
				label: 'Apps',
				links: [
					{ id: 'appstore', label: 'App Store', href: 'https://apps.apple.com', newTab: true, icon: 'appstore' },
					{ id: 'googleplay', label: 'Google Play', href: 'https://play.google.com', newTab: true, icon: 'googleplay' },
				],
			},
		],
		copyright: '© 2026 Social Income. All rights reserved.',
	},
};

export const WithLegalAction: Story = {
	args: {
		...Default.args,
		legal: <SiteFooterButton>Cookie settings</SiteFooterButton>,
	},
};

export const WithAside: Story = {
	args: {
		...WithLegalAction.args,
		aside: (
			<div className="bg-card text-foreground border-input flex h-80 flex-col gap-4 rounded-3xl border p-7 shadow-xs">
				<p className="text-2xl font-bold">Donate your 1%</p>
				<p className="text-muted-foreground text-sm">A form, e.g. the donation form, goes here.</p>
			</div>
		),
	},
};
