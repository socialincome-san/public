import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { PartnershipBadge } from '../../data-display/partnership-badge/partnership-badge';
import { LeadSection } from './lead-section';

const meta = {
	title: 'Layout/LeadSection',
	component: LeadSection,
	tags: ['autodocs'],
	parameters: {
		layout: 'padded',
		docs: {
			description: {
				component:
					'A large lead paragraph with a small label beside it (above it on small screens), e.g. the biography on a person page. The opening is set in the normal text color and the rest is muted. With `body`, longer text follows the lead in a smaller size. With `labelDescription` the label gets a dotted underline and explains itself in a tooltip.',
			},
		},
	},
	args: {
		label: 'About Aminata',
		children: 'Aminata leads the programs in Sierra Leone.',
		rest: (
			<>
				She joined in 2021 after years in community health and wrote{' '}
				<a href="https://www.socialincome.org/en/int/journal">how recipients are selected</a>. Today she coordinates the
				local teams and visits the communities every month. Outside of work she coaches a youth football team in Freetown.
			</>
		),
	},
} satisfies Meta<typeof LeadSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ShortBio: Story = {
	args: { children: 'Founder of Social Income.', rest: undefined },
};

export const WithBody: Story = {
	args: {
		label: 'About the university',
		children:
			'The University of Zurich was founded in 1833 as the first university in Europe established by a democratic state.',
		rest: undefined,
		body: 'With more than 28,000 students in seven faculties, from theology and law to medicine and the natural sciences, it is the largest university in Switzerland. It works closely with ETH Zurich, notably in medicine and the life sciences.',
	},
};

export const LabelWithDescription: Story = {
	args: {
		label: 'Moral ambition',
		labelDescription: 'Inspired by the School for Moral Ambition and the book by Rutger Bregman',
		rest: undefined,
	},
};

export const WithFooter: Story = {
	args: {
		footer: (
			<ul className="flex flex-wrap gap-2">
				<li>
					<PartnershipBadge name="ETH" href="https://example.com" />
				</li>
				<li>
					<PartnershipBadge name="University of Sierra Leone" />
				</li>
			</ul>
		),
	},
};
