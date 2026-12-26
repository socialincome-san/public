import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { fn } from 'storybook/test';
import { Button } from '../../actions/button/button';
import { AnnouncementBar } from './announcement-bar';

const action = (
	<Button variant="outline" size="sm">
		Donate now
	</Button>
);

const meta = {
	title: 'Feedback/AnnouncementBar',
	component: AnnouncementBar,
	tags: ['autodocs'],
	args: {
		label: 'Announcement',
		children: (
			<>
				Donations made by <strong>31 December</strong> count for this tax year.
			</>
		),
	},
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'One short message across the full width, above the site header. It is part of the page flow, so it never covers content. The caller decides when to show it and what the close button does.',
			},
		},
	},
} satisfies Meta<typeof AnnouncementBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Info: Story = {};

export const Highlight: Story = {
	args: { variant: 'highlight' },
};

export const Urgent: Story = {
	args: { variant: 'urgent' },
};

export const WithAction: Story = {
	args: { action },
};

export const Dismissible: Story = {
	args: {
		action,
		dismiss: { label: 'Close announcement', onClick: fn() },
	},
};

export const WithLink: Story = {
	args: {
		variant: 'highlight',
		children: (
			<>
				Cyclone relief in Sierra Leone: every donation this week goes to affected families.{' '}
				<a href="#appeal">Read the appeal</a>
			</>
		),
		dismiss: { label: 'Close announcement', onClick: fn() },
	},
};

export const WithAlternatives: Story = {
	parameters: {
		docs: {
			description: {
				story:
					'A bar that another one can replace, such as the one for a certain country, is as tall as the taller of the two. Here it leaves room for the button of the other.',
			},
		},
	},
	args: {
		alternatives: (
			<AnnouncementBar label="Announcement" action={action} dismiss={{ label: 'Close announcement', onClick: fn() }}>
				Donations made by 31 December count for this tax year in Switzerland.
			</AnnouncementBar>
		),
	},
};

export const MobileMessage: Story = {
	parameters: {
		viewport: { defaultViewport: 'mobile1' },
		docs: {
			description: {
				story:
					'Phones can get a shorter message of their own and go without the button, so the bar stays low. A link in the message then leads on.',
			},
		},
	},
	args: {
		mobileMessage: (
			<>
				Give by <strong>31 December</strong>. <a href="#campaign">Christmas campaign</a>
			</>
		),
		action,
		actionOnMobile: 'hidden',
		dismiss: { label: 'Close announcement', onClick: fn() },
	},
};

export const Mobile: Story = {
	parameters: {
		viewport: { defaultViewport: 'mobile1' },
	},
	args: {
		variant: 'urgent',
		children:
			'Donations made by 31 December count for this tax year. A message longer than two lines is cut off on phones, so the most important words come first.',
		action,
		dismiss: { label: 'Close announcement', onClick: fn() },
	},
};
