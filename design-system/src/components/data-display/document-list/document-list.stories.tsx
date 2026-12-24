import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ArrowUpRightIcon } from 'lucide-react';
import { GithubIcon } from '../../icons/social-icons/social-icons';
import { DocumentListEmpty, DocumentListGroup, DocumentListGroupFooter, DocumentListItem } from './document-list';

const sara = { name: 'Sara Brunner', firstName: 'Sara', href: '#sara-brunner' };
const kerstin = { name: 'Kerstin Huber', firstName: 'Kerstin', href: '#kerstin-huber' };
const lukas = { name: 'Lukas Meier', firstName: 'Lukas', href: '#lukas-meier' };

const meta = {
	title: 'Data Display/Document List',
	component: DocumentListItem,
	tags: ['autodocs'],
	args: {
		title: 'Annual Report 2025',
		authors: [sara],
		downloads: [
			{
				label: 'English & German',
				href: '#annual-report',
				ariaLabel: 'Download Annual Report 2025 in English & German',
				tooltip: 'English & German',
			},
		],
	},
	// The rows need the list of a group; the Group and Empty stories render their own
	decorators: [
		(Story, { parameters }) =>
			parameters.standalone ? (
				<Story />
			) : (
				<DocumentListGroup title="2025">
					<Story />
				</DocumentListGroup>
			),
	],
	parameters: {
		docs: {
			description: {
				component:
					'Downloadable documents grouped in cards, for example by year. Each row shows a thumbnail, up to three authors with stacked avatars, an optional note and one download per file. On narrow rows, several authors shorten to first names and downloads to their short label (e.g. EN). Documents can carry a tick (e.g. approved), and a group can end with a footer that explains it. A row can also show an icon of its own, tags and a link in place of a download.',
			},
		},
	},
} satisfies Meta<typeof DocumentListItem>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithNote: Story = {
	args: {
		title: 'Zewo Certification',
		authors: [lukas],
		note: 'Valid until Dec 2026',
		downloads: [{ label: 'German', href: '#zewo', ariaLabel: 'Download Zewo Certification in German' }],
	},
};

export const SeveralAuthors: Story = {
	args: {
		title: 'Financial Statement 2025',
		authors: [kerstin, sara, lukas],
		downloads: [
			{
				label: 'English',
				shortLabel: 'EN',
				href: '#statement-en',
				ariaLabel: 'Download Financial Statement 2025 in English',
			},
			{ label: 'German', shortLabel: 'DE', href: '#statement-de', ariaLabel: 'Download Financial Statement 2025 in German' },
		],
	},
};

export const Approved: Story = {
	args: { checkLabel: 'Approved by the Board' },
};

export const WithThumbnail: Story = {
	args: {
		thumbnailSrc: '/assets/storybook/market-sierra-leone.jpg',
	},
};

export const WithoutAuthors: Story = {
	args: { authors: undefined },
};

const issueLink = (title: string) => ({
	label: 'Start coding',
	href: `#${title}`,
	ariaLabel: `Start coding on ${title}`,
	icon: <ArrowUpRightIcon aria-hidden />,
});

export const LinksWithTags: Story = {
	parameters: {
		standalone: true,
		docs: {
			description: {
				story:
					'A group of things to open rather than download: the group names what its rows share, each row has an icon of its own, tags and a link button. The footer link shows the people it leads to.',
			},
		},
	},
	render: () => (
		<div className="w-160 max-w-full">
			<DocumentListGroup
				title="Good first issues"
				tag="Good first issue"
				footer={
					<DocumentListGroupFooter
						message="23 issues with this label have already been solved."
						linkLabel="Meet your review team"
						linkHref="#team"
						linkPeople={[sara, kerstin, lukas]}
					/>
				}
			>
				<DocumentListItem
					title="Add candidate count pill to country page"
					icon={<GithubIcon />}
					tags={['Help wanted', 'Website']}
					downloads={[issueLink('Add candidate count pill to country page')]}
				/>
				<DocumentListItem
					title="Keep search field expanded on larger screens"
					icon={<GithubIcon />}
					downloads={[issueLink('Keep search field expanded on larger screens')]}
				/>
			</DocumentListGroup>
		</div>
	),
};

export const Group: Story = {
	parameters: { standalone: true },
	render: () => (
		<DocumentListGroup
			title="2025"
			footer={
				<DocumentListGroupFooter
					message="These documents have been reviewed and approved by our Board."
					linkLabel="Meet our Board"
					linkHref="#board"
				/>
			}
		>
			<DocumentListItem
				title="Annual Report 2025"
				authors={[sara]}
				checkLabel="Approved by the Board"
				downloads={[{ label: 'English & German', href: '#annual', ariaLabel: 'Download Annual Report 2025' }]}
			/>
			<DocumentListItem
				title="Financial Statement 2025"
				authors={[kerstin, lukas]}
				downloads={[
					{
						label: 'English',
						shortLabel: 'EN',
						href: '#statement-en',
						ariaLabel: 'Download Financial Statement 2025 in English',
					},
					{
						label: 'German',
						shortLabel: 'DE',
						href: '#statement-de',
						ariaLabel: 'Download Financial Statement 2025 in German',
					},
				]}
			/>
			<DocumentListItem
				title="Audit Report 2025"
				authors={[kerstin]}
				checkLabel="Approved by the Board"
				downloads={[{ label: 'German', href: '#audit', ariaLabel: 'Download Audit Report 2025 in German' }]}
			/>
		</DocumentListGroup>
	),
};

export const GroupWithoutHeader: Story = {
	parameters: { standalone: true },
	render: () => (
		<div className="w-160 max-w-full">
			<DocumentListGroup>
				<DocumentListItem
					title="Annual Report 2025"
					authors={[sara]}
					downloads={[{ label: 'English & German', href: '#annual-2025', ariaLabel: 'Download Annual Report 2025' }]}
				/>
				<DocumentListItem
					title="Annual Report 2024"
					authors={[kerstin]}
					downloads={[{ label: 'English & German', href: '#annual-2024', ariaLabel: 'Download Annual Report 2024' }]}
				/>
			</DocumentListGroup>
		</div>
	),
};

export const Empty: Story = {
	parameters: { standalone: true },
	render: () => <DocumentListEmpty message="No documents match your search." />,
};
