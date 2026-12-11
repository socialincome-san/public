import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '../../actions/button/button';
import { LinkPill } from '../../actions/link-pill/link-pill';
import { Badge } from '../badge/badge';
import { CountryFlag } from '../country-flag/country-flag';
import { ScoreGauge } from '../score-gauge/score-gauge';
import { Stat } from '../stat/stat';
import { StatusCard } from '../status-card/status-card';
import { Assessment, AssessmentItem, AssessmentNote } from './assessment';

const countryCard = (code: string, name: string, programs: string, recipients: string, candidates?: string) => (
	<StatusCard
		inset="sm"
		status={{
			text: candidates ?? 'There are currently no candidates',
			variant: candidates ? 'confirm' : 'secondary',
			action: (
				<Button variant="outline" size="sm">
					Start
				</Button>
			),
		}}
	>
		<div className="flex flex-col gap-3">
			<div className="flex items-center gap-2">
				<CountryFlag country={code} size="md" decorative />
				<span className="text-foreground font-medium">{name}</span>
			</div>
			<div className="grid grid-cols-2 gap-3">
				<Stat label="Programs" value={programs} size="lg" />
				<Stat label="Recipients" value={recipients} size="lg" />
			</div>
		</div>
	</StatusCard>
);

const notActiveNote = (
	<AssessmentNote
		title="Social Income is not yet active"
		description="We currently have no program in Kenya."
		optionsLabel="Start a program in one of the active countries instead"
		options={[
			{ id: 'sl', card: countryCard('sl', 'Sierra Leone', '7', '1,540', '35 candidates ready to enroll') },
			{ id: 'lr', card: countryCard('lr', 'Liberia', '1', '40') },
			{ id: 'gh', card: countryCard('gh', 'Ghana', '1', '40') },
		]}
	/>
);

const meta = {
	title: 'Data Display/Assessment',
	component: Assessment,
	tags: ['autodocs'],
	args: {
		media: <CountryFlag country="ke" decorative />,
		title: 'Kenya is suitable for direct cash transfers',
		score: <ScoreGauge value={4} max={4} label="Country readiness" description="4 of 4 conditions met" />,
		children: (
			<>
				<AssessmentItem
					status="positive"
					statusLabel="Met"
					title="Market functionality"
					action={<LinkPill label="WFP" href="https://www.wfp.org" external />}
				>
					Market functionality in Kenya appears intact.
				</AssessmentItem>
				<AssessmentItem
					status="positive"
					statusLabel="Met"
					title="Mobile money infrastructure"
					action={<Badge size="lg">SI research</Badge>}
				>
					Mobile money infrastructure appears sufficient. 3 active providers: M-Pesa, Airtel Money, T-Kash.
				</AssessmentItem>
				<AssessmentItem
					status="positive"
					statusLabel="Met"
					title="Mobile network coverage"
					action={<LinkPill label="ITU" href="https://www.itu.int" external />}
				>
					Mobile network coverage is considered sufficient, with 96% population coverage.
				</AssessmentItem>
				<AssessmentItem status="positive" statusLabel="Met" title="Sanction status">
					Kenya is not subject to international sanctions.
				</AssessmentItem>
			</>
		),
	},
	parameters: {
		docs: {
			description: {
				component:
					'A verdict with its score and the items behind it, each with a status, what was found and where it comes from. It lays itself out by its own width, so it fits a page as well as a narrow text column. Put it in a card, e.g. a StatusCard.',
			},
		},
	},
	// The assessment takes the width it is given; on its own in the centered canvas it would have none
	decorators: [
		(Story) => (
			<div className="w-[min(52rem,calc(100vw-2rem))]">
				<Story />
			</div>
		),
	],
} satisfies Meta<typeof Assessment>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AllPositive: Story = {};

export const Mixed: Story = {
	args: {
		media: <CountryFlag country="sd" decorative />,
		title: 'Sudan is only partly ready for direct cash transfers',
		score: <ScoreGauge value={2} max={4} label="Country readiness" description="2 of 4 conditions met" />,
		children: (
			<>
				<AssessmentItem status="negative" statusLabel="Not met" title="Market functionality">
					Market functionality in Sudan may be impaired.
				</AssessmentItem>
				<AssessmentItem
					status="positive"
					statusLabel="Met"
					title="Mobile money infrastructure"
					action={<Badge size="lg">SI research</Badge>}
				>
					Mobile money infrastructure appears sufficient. 1 active provider: MTN MoMo.
				</AssessmentItem>
				<AssessmentItem status="positive" statusLabel="Met" title="Mobile network coverage">
					Mobile network coverage is considered sufficient, with 87% population coverage on 3G.
				</AssessmentItem>
				<AssessmentItem
					status="caution"
					statusLabel="Restrictions"
					title="Sanction status"
					action={<Badge size="lg">Source: EU Sanctions Map & US Sanctions List</Badge>}
				>
					Sudan is subject to international sanctions.
				</AssessmentItem>
			</>
		),
	},
};

/** Without descriptions and sources: the short form for a text about something else. */
export const TitlesOnly: Story = {
	args: {
		children: (
			<>
				<AssessmentItem status="positive" statusLabel="Met" title="Market functionality" />
				<AssessmentItem status="positive" statusLabel="Met" title="Mobile money infrastructure" />
				<AssessmentItem status="negative" statusLabel="Not met" title="Mobile network coverage" />
				<AssessmentItem status="caution" statusLabel="Restrictions" title="Sanction status" />
			</>
		),
		score: <ScoreGauge value={2} max={4} label="Country readiness" description="2 of 4 conditions met" />,
		title: 'Kenya is only partly ready for direct cash transfers',
	},
};

export const WithNote: Story = {
	args: { footer: notActiveNote },
};

/** In a card whose status line says what to do next. */
export const InStatusCard: Story = {
	args: {
		media: <CountryFlag country="sl" decorative />,
		title: 'Sierra Leone is suitable for direct cash transfers',
	},
	decorators: [
		(Story) => (
			<StatusCard
				status={{
					text: 'Build your own program in Sierra Leone with up to 35 recipients',
					variant: 'confirm',
					action: (
						<Button variant="outline" size="sm">
							Start
						</Button>
					),
				}}
			>
				<Story />
			</StatusCard>
		),
	],
};

/** In a narrow column the score moves below the title, the sources below the texts and the cards below each other. */
export const Narrow: Story = {
	args: { footer: notActiveNote },
	decorators: [
		(Story) => (
			<div className="w-80">
				<StatusCard status={{ variant: 'secondary' }}>
					<Story />
				</StatusCard>
			</div>
		),
	],
};
