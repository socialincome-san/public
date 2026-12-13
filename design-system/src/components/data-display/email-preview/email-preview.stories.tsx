import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { EmailPreview } from './email-preview';

const meta = {
	title: 'Data Display/Email Preview',
	component: EmailPreview,
	tags: ['autodocs'],
	decorators: [
		(Story) => (
			<div className="w-[640px] max-w-full">
				<Story />
			</div>
		),
	],
	args: {
		headers: [
			{ label: 'From', value: 'hello@socialincome.org' },
			{ label: 'To', value: 'staff@socialincome.org' },
			{ label: 'Subject', value: 'Campaign created: Run for Sierra Leone' },
		],
		body: `Hi,

Alex Creator created the campaign "Run for Sierra Leone". The campaign page is live.

Goal: CHF 5000
Ends: 2027-03-31

Campaign: https://socialincome.org/en/int/campaigns/run-for-sierra-leone`,
	},
	parameters: {
		docs: {
			description: {
				component:
					'Shows an email with its envelope lines, e.g. to preview a notification with sample data. Plain text by default; an HTML document renders in a sandboxed frame.',
			},
		},
	},
} satisfies Meta<typeof EmailPreview>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithFootnote: Story = {
	args: { footnote: 'SendGrid renders template d-215d4d09 instead; this is the plain-text fallback stored in the log.' },
};

export const Html: Story = {
	args: {
		headers: [
			{ label: 'From', value: 'hello@socialincome.org' },
			{ label: 'To', value: 'lea@example.com' },
			{ label: 'Subject', value: 'Welcome Lea | Social Income' },
		],
		html: {
			title: 'Email: Welcome Lea | Social Income',
			document: `<!DOCTYPE html>
<html lang="en">
	<body style="margin:0;padding:24px;background-color:#fdf6e8;font-family:Helvetica,Arial,sans-serif;color:#191a19">
		<h1 style="margin:0 0 16px;font-size:32px;line-height:40px">From human to human. From phone to phone.</h1>
		<p style="font-size:18px;line-height:26px">Hi Lea,</p>
		<p style="font-size:18px;line-height:26px">You are now part of a committed community that addresses inequality with direct cash transfers.</p>
	</body>
</html>`,
		},
		footnote: 'Rendered with sample data in English.',
	},
};

export const MissingReceivers: Story = {
	args: {
		headers: [
			{ label: 'From', value: 'hello@socialincome.org' },
			{ label: 'To', value: '' },
			{ label: 'Subject', value: 'Monthly summary — October 2026' },
		],
	},
};
