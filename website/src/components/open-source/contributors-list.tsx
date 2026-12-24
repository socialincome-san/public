'use client';

import { GITHUB_HELP_WANTED_LABEL, type GithubContributor } from '@/modules/github/github.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { cn } from '@socialincome/design-system/cn';
import { Badge } from '@socialincome/design-system/data-display/badge/badge';
import { Marquee } from '@socialincome/design-system/data-display/marquee/marquee';
import { PersonPill } from '@socialincome/design-system/data-display/person-pill/person-pill';
import {
	RankedList,
	RankedPodium,
	RankedPodiumCard,
	RankedRow,
} from '@socialincome/design-system/data-display/ranked-list/ranked-list';
import { Separator } from '@socialincome/design-system/data-display/separator/separator';
import { PeopleIcon } from '@socialincome/design-system/icons/custom-icons/custom-icons';
import { GithubIcon } from '@socialincome/design-system/icons/social-icons/social-icons';
import { CtaBanner } from '@socialincome/design-system/layout/cta-banner/cta-banner';
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogScrollFade,
	DialogTitle,
} from '@socialincome/design-system/overlays/dialog/dialog';
import { ArrowUpRight, Trophy } from 'lucide-react';
import { useLocale } from 'next-intl';
import { type ReactNode, useRef, useSyncExternalStore } from 'react';

export type MaxRows = 1 | 2 | 3 | 4;

// The open stats are part of the address, so a link can open them: "#contributors", or "#contributors/mkue" with
// that person highlighted
const STATS_HASH = '#contributors';
const getStatsHash = (name?: string) => (name ? `${STATS_HASH}/${encodeURIComponent(name)}` : STATS_HASH);

// The app router changes the address without a `hashchange`, e.g. for a link to "#contributors" on this very page.
// The Navigation API reports those changes too; a browser without it only misses that one case
const subscribeToHash = (onChange: () => void) => {
	const navigation = 'navigation' in window ? window.navigation : undefined;
	window.addEventListener('hashchange', onChange);
	navigation?.addEventListener('currententrychange', onChange);

	return () => {
		window.removeEventListener('hashchange', onChange);
		navigation?.removeEventListener('currententrychange', onChange);
	};
};
const getHash = () => window.location.hash;
const getServerHash = () => '';
// Replaces the entry, so opening and closing leave no trail in the history. That fires no event, hence the dispatch
const setHash = (hash: string) => {
	window.history.replaceState(null, '', hash || window.location.pathname + window.location.search);
	window.dispatchEvent(new HashChangeEvent('hashchange'));
};

// What a volunteer's profile adds to their GitHub account
export type ContributorProfile = {
	href: string;
	name: string;
	country?: { code: string; name: string };
};

// Twice the portrait's size in the pill; GitHub serves 460px otherwise, and every portrait loads at once
const AVATAR_PIXELS = 88;

// A moving row takes the same time for one round whatever its length. Longer rows would rush by; shorter ones
// would not fill the widest strip (`max-w` below), and a gap would open before the row starts again.
const MIN_PILLS_PER_MOVING_ROW = 14;
const MAX_PILLS_PER_MOVING_ROW = 16;

const MAX_NAME_LETTERS = 17;

const PODIUM_RANKS = [1, 2, 3] as const;

const REPOSITORY_URL = 'https://github.com/socialincome-san/public';
const README_URL = `${REPOSITORY_URL}/blob/main/README.md`;
const HELP_WANTED_ISSUES_URL = `${REPOSITORY_URL}/issues?q=${encodeURIComponent(`is:issue state:open label:"${GITHUB_HELP_WANTED_LABEL}"`)}`;

// One letter more stays whole: the ellipsis would take its place and save no room
const shortenName = (name: string) => (name.length > MAX_NAME_LETTERS + 1 ? `${name.slice(0, MAX_NAME_LETTERS)}…` : name);

// At module level, so React calls it once when the row appears and not again on every render
const scrollIntoView = (element: HTMLLIElement | null) => element?.scrollIntoView({ block: 'center' });

const getAvatarSrc = (avatarUrl: string) => {
	const url = new URL(avatarUrl);
	url.searchParams.set('s', String(AVATAR_PIXELS));

	return url.toString();
};

// The standing list shows about as many pills as rows × columns of a grid would,
// counted per breakpoint. Spelled out because Tailwind only sees literal classes.
const HIDE_AFTER_ROWS: Record<MaxRows, string> = {
	1: 'max-sm:*:nth-[n+2]:hidden sm:max-md:*:nth-[n+3]:hidden md:max-xl:*:nth-[n+4]:hidden xl:max-2xl:*:nth-[n+5]:hidden 2xl:*:nth-[n+6]:hidden',
	2: 'max-sm:*:nth-[n+3]:hidden sm:max-md:*:nth-[n+5]:hidden md:max-xl:*:nth-[n+7]:hidden xl:max-2xl:*:nth-[n+9]:hidden 2xl:*:nth-[n+11]:hidden',
	3: 'max-sm:*:nth-[n+4]:hidden sm:max-md:*:nth-[n+7]:hidden md:max-xl:*:nth-[n+10]:hidden xl:max-2xl:*:nth-[n+13]:hidden 2xl:*:nth-[n+16]:hidden',
	4: 'max-sm:*:nth-[n+5]:hidden sm:max-md:*:nth-[n+9]:hidden md:max-xl:*:nth-[n+13]:hidden xl:max-2xl:*:nth-[n+17]:hidden 2xl:*:nth-[n+21]:hidden',
};

type Props = {
	contributors: GithubContributor[];
	// Volunteer profiles by GitHub name in lower case
	profiles: Map<string, ContributorProfile>;
	maxRows: MaxRows;
	// Stands in the ranking below the last person with this many commits
	profileMinCommits: number;
	profileNote: ReactNode;
	statsButtonLabel: string;
	statsTitle: string;
	statsCountLabel: string;
	statsDescription: string;
	closeLabel: string;
	topThreeLabel: string;
	// For the ranks one to three, e.g. "Most active developer"
	podiumLabels: string[];
	githubLabel: string;
	profileLabel: string;
	startTitle: string;
	startLabel: string;
	readmeLabel: string;
	commitSingularLabel: string;
	commitPluralLabel: string;
};

export const ContributorsList = ({
	contributors,
	profiles,
	maxRows,
	profileMinCommits,
	profileNote,
	statsButtonLabel,
	statsTitle,
	statsCountLabel,
	statsDescription,
	closeLabel,
	topThreeLabel,
	podiumLabels,
	githubLabel,
	profileLabel,
	startTitle,
	startLabel,
	readmeLabel,
	commitSingularLabel,
	commitPluralLabel,
}: Props) => {
	const locale = useLocale();
	const statsButtonRef = useRef<HTMLButtonElement>(null);
	const openerRef = useRef<Element | null>(null);
	const hash = useSyncExternalStore(subscribeToHash, getHash, getServerHash);
	const statsOpen = contributors.length > 0 && (hash === STATS_HASH || hash.startsWith(`${STATS_HASH}/`));
	const selectedId = contributors.find(({ name }) => getStatsHash(name).toLowerCase() === hash.toLowerCase())?.id;
	const movingRowCount = Math.min(maxRows, Math.floor(contributors.length / MIN_PILLS_PER_MOVING_ROW));
	const ranking = contributors.toSorted((left, right) => right.commits - left.commits);
	const numberFormat = new Intl.NumberFormat(locale);

	const getCommitLabel = (commits: number) => (commits === 1 ? commitSingularLabel : commitPluralLabel);
	const getPillProps = ({ name, commits, avatarUrl }: GithubContributor) => ({
		firstName: shortenName(name),
		subline: `${commits} ${getCommitLabel(commits)}`,
		image: { src: getAvatarSrc(avatarUrl), alt: '' },
		onClick: () => setHash(getStatsHash(name)),
	});
	const getRankedProps = ({ id, name, commits, avatarUrl }: GithubContributor) => {
		const profile = profiles.get(name.toLowerCase());
		const isSelected = id === selectedId;

		return {
			highlighted: isSelected,
			ref: isSelected ? scrollIntoView : undefined,
			name: profile?.name ?? name,
			secondaryName: profile ? name : undefined,
			country: profile?.country,
			value: numberFormat.format(commits),
			unit: getCommitLabel(commits),
			imageSrc: getAvatarSrc(avatarUrl),
			links: [
				{
					label: githubLabel,
					href: `https://github.com/${name}`,
					icon: <GithubIcon />,
					external: true,
					ariaLabel: `${githubLabel}: ${name}`,
				},
				...(profile
					? [
							{
								label: profileLabel,
								href: profile.href,
								ariaLabel: `${profileLabel}: ${profile.name}`,
							},
						]
					: []),
			],
		};
	};
	const rows = ranking.slice(PODIUM_RANKS.length);
	const rowsWithProfile = rows.filter(({ commits }) => commits >= profileMinCommits);
	const rowsBelow = rows.slice(rowsWithProfile.length);
	const firstRankBelow = PODIUM_RANKS.length + rowsWithProfile.length + 1;
	const renderRows = (people: GithubContributor[], firstRank: number) =>
		people.map((contributor, index) => (
			<RankedRow key={contributor.id} rank={firstRank + index} valueLayout="stacked" {...getRankedProps(contributor)} />
		));
	// Dealt out in turn, so every row starts with one of the people with the most commits
	const movingRows = Array.from({ length: movingRowCount }, (_, row) =>
		contributors.slice(0, movingRowCount * MAX_PILLS_PER_MOVING_ROW).filter((_, index) => index % movingRowCount === row),
	);

	return (
		<>
			{movingRowCount > 0 && (
				// As wide as the window (or the column the block sits in), so the pills drift in and out at its edges
				<div className="relative left-1/2 flex w-[100cqi] max-w-[137.5rem] -translate-x-1/2 flex-col gap-3 motion-reduce:hidden">
					{movingRows.map((row, index) => (
						<Marquee key={row[0].id} direction={index % 2 === 0 ? 'left' : 'right'} speed="slowest" interactive>
							{/* Out of the tab order: nobody should tab through every pill, and the button below opens the same list */}
							<ul className="flex gap-3 pr-3">
								{row.map((contributor) => (
									<li key={contributor.id}>
										<PersonPill {...getPillProps(contributor)} inTabOrder={false} />
									</li>
								))}
							</ul>
						</Marquee>
					))}
				</div>
			)}
			{/* Without motion, and with too few people for a moving row, the pills stand still */}
			<ul
				className={cn(
					'flex flex-wrap justify-center gap-3',
					movingRowCount > 0 && 'motion-safe:hidden',
					HIDE_AFTER_ROWS[maxRows],
				)}
			>
				{contributors.map((contributor) => (
					<li key={contributor.id} className="flex max-w-full">
						<PersonPill {...getPillProps(contributor)} />
					</li>
				))}
			</ul>
			{contributors.length > 0 && (
				<div className="mt-10 flex justify-center">
					<Button ref={statsButtonRef} onClick={() => setHash(STATS_HASH)}>
						<Trophy aria-hidden="true" />
						{statsButtonLabel}
					</Button>
				</div>
			)}
			<Dialog open={statsOpen} onOpenChange={(open) => (open ? undefined : setHash(''))}>
				<DialogContent
					size="lg"
					height="full"
					closeLabel={closeLabel}
					// A click anywhere but on the marked person takes the mark away. Read from the address, not from this
					// render: the close button has already cleared it by the time its click arrives here. Not for a link:
					// replacing the entry would make the router drop the navigation the link has just started
					onClick={(event) => {
						const hasMarkedPerson = window.location.hash.startsWith(`${STATS_HASH}/`);
						if (hasMarkedPerson && event.target instanceof Element && !event.target.closest('[aria-current="true"], a')) {
							setHash(STATS_HASH);
						}
					}}
					// Opened by a link nobody has clicked or typed yet: focusing the body would draw its focus ring around
					// the whole list, so the dialog itself takes the focus
					onOpenAutoFocus={(event) => {
						openerRef.current = document.activeElement;
						if (event.currentTarget instanceof HTMLElement) {
							event.preventDefault();
							event.currentTarget.focus();
						}
					}}
					// The dialog has no trigger to return the focus to. Nothing had it when the address opened the dialog
					onCloseAutoFocus={(event) => {
						event.preventDefault();
						const opener = openerRef.current;
						const target = opener instanceof HTMLElement && opener !== document.body ? opener : statsButtonRef.current;
						target?.focus({ preventScroll: true });
					}}
				>
					<DialogHeader>
						<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
							<DialogTitle>{statsTitle}</DialogTitle>
							<Badge variant="gradient-outline" size="xl">
								<PeopleIcon />
								{statsCountLabel}
							</Badge>
						</div>
						<DialogDescription visuallyHidden>{statsDescription}</DialogDescription>
					</DialogHeader>
					<DialogBody>
						<div className="flex flex-col gap-4">
							<RankedPodium ariaLabel={topThreeLabel}>
								{PODIUM_RANKS.flatMap((rank) => {
									const contributor = ranking.at(rank - 1);

									return contributor
										? [
												<RankedPodiumCard
													key={contributor.id}
													rank={rank}
													label={podiumLabels[rank - 1]}
													valueLayout="stacked"
													{...getRankedProps(contributor)}
												/>,
											]
										: [];
								})}
							</RankedPodium>
							{/* Two lists, so the note between them does not count as a rank */}
							<div className="flex flex-col">
								{rowsWithProfile.length > 0 ? (
									<RankedList ariaLabel={statsDescription} start={PODIUM_RANKS.length + 1}>
										{renderRows(rowsWithProfile, PODIUM_RANKS.length + 1)}
									</RankedList>
								) : null}
								{rowsBelow.length > 0 ? (
									<>
										<div className="py-3">
											<Separator label={profileNote} />
										</div>
										<RankedList ariaLabel={rowsWithProfile.length > 0 ? undefined : statsDescription} start={firstRankBelow}>
											{renderRows(rowsBelow, firstRankBelow)}
										</RankedList>
									</>
								) : null}
							</div>
							<CtaBanner
								size="compact"
								title={startTitle}
								action={
									<div className="flex flex-wrap gap-3">
										<Button asChild variant="secondary">
											<a href={HELP_WANTED_ISSUES_URL} target="_blank" rel="noopener noreferrer">
												{startLabel}
												<ArrowUpRight aria-hidden="true" />
											</a>
										</Button>
										<Button asChild variant="outline-inverse">
											<a href={README_URL} target="_blank" rel="noopener noreferrer">
												<GithubIcon />
												{readmeLabel}
											</a>
										</Button>
									</div>
								}
							/>
						</div>
						<DialogScrollFade />
					</DialogBody>
				</DialogContent>
			</Dialog>
		</>
	);
};
