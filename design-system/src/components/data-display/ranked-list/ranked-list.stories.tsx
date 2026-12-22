import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { UserRound } from 'lucide-react';
import { type ReactNode } from 'react';
import { GithubIcon } from '../../icons/social-icons/social-icons';
import { RankedList, RankedPodium, RankedPodiumCard, RankedRow, type RankedLink } from './ranked-list';

const PORTRAIT = '/assets/storybook/placeholder-portrait.svg';

type Person = {
	name: string;
	value: number;
	hasProfile: boolean;
	realName?: string;
	country?: { code: string; name: string };
};

const SIERRA_LEONE = { code: 'SL', name: 'Sierra Leone' };
const SWITZERLAND = { code: 'CH', name: 'Switzerland' };

const PEOPLE: Person[] = [
	{ name: 'aminata-kamara', value: 1204, hasProfile: true, realName: 'Aminata Kamara', country: SIERRA_LEONE },
	{ name: 'msesay', value: 842, hasProfile: false },
	{ name: 'lea-strohm', value: 301, hasProfile: true, realName: 'Lea Katharina Strohm', country: SWITZERLAND },
	{ name: 'ibangura', value: 120, hasProfile: true, realName: 'Ibrahim Bangura', country: SIERRA_LEONE },
	{ name: 'fatmata', value: 48, hasProfile: false },
	{ name: 'skoroma', value: 12, hasProfile: false },
	// Somebody with a profile that names no country
	{ name: 'mariama-jalloh', value: 2, hasProfile: true, realName: 'Mariama Jalloh' },
	{ name: 'abu', value: 1, hasProfile: false },
];

// With real names an entry shows the name of the person, their user name in grey and the flag of their country
const getNames = ({ name, realName, country }: Person, withRealNames: boolean) =>
	withRealNames && realName ? { name: realName, secondaryName: name, country } : { name };

const getLinks = (name: string, hasProfile: boolean): RankedLink[] => [
	{ label: 'GitHub', href: `#github-${name}`, icon: <GithubIcon />, external: true, ariaLabel: `GitHub: ${name}` },
	...(hasProfile
		? [
				{
					label: 'Volunteer profile',
					href: `#profile-${name}`,
					icon: <UserRound />,
					ariaLabel: `Volunteer profile: ${name}`,
				},
			]
		: []),
];

const getUnit = (value: number) => (value === 1 ? 'commit' : 'commits');

type RowOptions = {
	withImage?: boolean;
	withLinks?: boolean;
	withRealNames?: boolean;
	valueLayout?: 'inline' | 'stacked';
	from?: number;
	highlightedRank?: number;
};

const renderRows = ({
	withImage = true,
	withLinks = true,
	withRealNames = false,
	valueLayout,
	from = 0,
	highlightedRank,
}: RowOptions = {}) =>
	PEOPLE.slice(from).map((person, index) => {
		const { name, value, hasProfile } = person;

		return (
			<RankedRow
				key={name}
				rank={from + index + 1}
				{...getNames(person, withRealNames)}
				value={value.toLocaleString('en')}
				unit={getUnit(value)}
				imageSrc={withImage ? PORTRAIT : undefined}
				links={withLinks ? getLinks(name, hasProfile) : undefined}
				highlighted={from + index + 1 === highlightedRank}
				valueLayout={valueLayout}
			/>
		);
	});

const PODIUM_RANKS = [1, 2, 3] as const;
const PODIUM_LABELS = ['Most active developer', 'Second most active developer', 'Third most active developer'];

const renderPodium = ({
	withImage = true,
	withLinks = true,
	withRealNames = false,
	valueLayout,
	highlightedRank,
}: RowOptions = {}) => (
	<RankedPodium ariaLabel="Top three by commits">
		{PODIUM_RANKS.map((rank) => {
			const person = PEOPLE[rank - 1];
			const { name, value, hasProfile } = person;

			return (
				<RankedPodiumCard
					key={name}
					rank={rank}
					label={PODIUM_LABELS[rank - 1]}
					{...getNames(person, withRealNames)}
					value={value.toLocaleString('en')}
					unit={getUnit(value)}
					imageSrc={withImage ? PORTRAIT : undefined}
					links={withLinks ? getLinks(name, hasProfile) : undefined}
					highlighted={rank === highlightedRank}
					valueLayout={valueLayout}
				/>
			);
		})}
	</RankedPodium>
);

const meta = {
	title: 'Data Display/RankedList',
	component: RankedList,
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'A ranking of people or things by one number, highest first, e.g. contributors by commits. Every entry shows its rank as a number in a circle. The first three can stand on a gold, a silver and a bronze card each in a `RankedPodium`, above a list that then starts at four (`start`); a `label` next to the rank says what it stands for. The podium cards stand next to each other where they fit and below each other in a narrow space. `links` are labelled chips, so it is clear where each click leads; an `external` link shows an arrow and opens in a new tab. With a `secondaryName` an entry shows two names, e.g. the real name of a person and their user name in grey, and with a `country` a round flag at the corner of the portrait. With `valueLayout="stacked"` a row and a podium card set the value apart, a large number above a small unit: at the end of the row, and in a footer of the card next to its rank and label, which leaves the names room next to the portrait. `highlighted` frames the one entry somebody came for; pass a `ref` to scroll to it.',
			},
		},
	},
	args: {
		ariaLabel: 'Contributors by commits',
		children: renderRows(),
	},
} satisfies Meta<typeof RankedList>;

export default meta;

type Story = StoryObj<typeof meta>;

type FrameProps = {
	width: 'narrow' | 'dialog' | 'wide';
	children: ReactNode;
};

// The padding is the room at the sides that the frame of a highlighted row needs
const FRAME_WIDTHS = { narrow: 'w-80 px-3', dialog: 'max-w-md px-3', wide: 'w-[39rem] px-3' };

const Frame = ({ width, children }: FrameProps) => (
	<div className={`${FRAME_WIDTHS[width]} flex flex-col gap-4`}>{children}</div>
);

export const Default: Story = {
	render: (args) => (
		<Frame width="dialog">
			<RankedList {...args} />
		</Frame>
	),
};

export const WithoutLinks: Story = {
	...Default,
	args: {
		children: renderRows({ withLinks: false }),
	},
};

export const WithoutImages: Story = {
	...Default,
	args: {
		children: renderRows({ withImage: false }),
	},
};

export const WithoutUnit: Story = {
	...Default,
	args: {
		children: (
			<>
				<RankedRow rank={1} name="Sierra Leone" value="1,204" />
				<RankedRow rank={2} name="Ghana" value="842" />
				<RankedRow rank={3} name="Liberia" value="301" />
				<RankedRow rank={4} name="Guinea" value="120" />
			</>
		),
	},
};

export const LongNames: Story = {
	args: {
		children: (
			<>
				<RankedRow
					rank={1}
					name="aminata-kadiatu-kamara-bangura"
					value="1,204"
					unit="commits"
					imageSrc={PORTRAIT}
					links={getLinks('aminata-kadiatu-kamara-bangura', true)}
				/>
				<RankedRow
					rank={12}
					name="mohamed-alhaji-sesay-koroma"
					value="48"
					unit="commits"
					imageSrc={PORTRAIT}
					links={getLinks('mohamed-alhaji-sesay-koroma', false)}
				/>
			</>
		),
	},
	render: (args) => (
		<Frame width="narrow">
			<RankedList {...args} />
		</Frame>
	),
};

const podiumArgs = {
	start: 4,
	children: renderRows({ from: 3 }),
};

export const WithPodium: Story = {
	args: podiumArgs,
	render: (args) => (
		<Frame width="wide">
			{renderPodium()}
			<RankedList {...args} />
		</Frame>
	),
};

export const WithPodiumNarrow: Story = {
	args: podiumArgs,
	render: (args) => (
		<Frame width="narrow">
			{renderPodium()}
			<RankedList {...args} />
		</Frame>
	),
};

const realNamesArgs = {
	start: 4,
	children: renderRows({ from: 3, withRealNames: true }),
};

export const WithRealNames: Story = {
	args: realNamesArgs,
	render: (args) => (
		<Frame width="wide">
			{renderPodium({ withRealNames: true })}
			<RankedList {...args} />
		</Frame>
	),
};

export const WithRealNamesNarrow: Story = {
	args: realNamesArgs,
	render: (args) => (
		<Frame width="narrow">
			{renderPodium({ withRealNames: true })}
			<RankedList {...args} />
		</Frame>
	),
};

const stackedValuesArgs = {
	start: 4,
	children: renderRows({ from: 3, withRealNames: true, valueLayout: 'stacked' }),
};

export const StackedValues: Story = {
	args: stackedValuesArgs,
	render: (args) => (
		<Frame width="wide">
			{renderPodium({ withRealNames: true, valueLayout: 'stacked' })}
			<RankedList {...args} />
		</Frame>
	),
};

export const StackedValuesNarrow: Story = {
	args: stackedValuesArgs,
	render: (args) => (
		<Frame width="narrow">
			{renderPodium({ withRealNames: true, valueLayout: 'stacked' })}
			<RankedList {...args} />
		</Frame>
	),
};

export const WithPodiumWithoutLinks: Story = {
	args: {
		start: 4,
		children: renderRows({ from: 3, withLinks: false, withImage: false }),
	},
	render: (args) => (
		<Frame width="wide">
			{renderPodium({ withLinks: false, withImage: false })}
			<RankedList {...args} />
		</Frame>
	),
};

export const HighlightedRow: Story = {
	args: {
		start: 4,
		children: renderRows({ from: 3, highlightedRank: 5 }),
	},
	render: WithPodium.render,
};

export const HighlightedPodiumCard: Story = {
	args: podiumArgs,
	render: (args) => (
		<Frame width="wide">
			{renderPodium({ highlightedRank: 2 })}
			<RankedList {...args} />
		</Frame>
	),
};
