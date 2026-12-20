'use client';

import type { GithubContributor } from '@/modules/github/github.types';
import { Button } from '@socialincome/design-system/actions/button/button';
import { cn } from '@socialincome/design-system/cn';
import { Marquee } from '@socialincome/design-system/data-display/marquee/marquee';
import { PersonPill } from '@socialincome/design-system/data-display/person-pill/person-pill';
import { useState } from 'react';

export type MaxRows = 1 | 2 | 3 | 4;

// Twice the portrait's size in the pill; GitHub serves 460px otherwise, and every portrait loads at once
const AVATAR_PIXELS = 88;

// A shorter row would not fill a wide screen, and its copy would show next to it
const MIN_PILLS_PER_MOVING_ROW = 8;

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

// Per breakpoint range: its column count and the class that hides the button there.
const HIDE_BUTTON_AT: { columns: number; hidden: string }[] = [
	{ columns: 1, hidden: 'max-sm:hidden' },
	{ columns: 2, hidden: 'sm:max-md:hidden' },
	{ columns: 3, hidden: 'md:max-xl:hidden' },
	{ columns: 4, hidden: 'xl:max-2xl:hidden' },
	{ columns: 5, hidden: '2xl:hidden' },
];

type Props = {
	contributors: GithubContributor[];
	maxRows: MaxRows;
	showAllLabel: string;
	commitSingularLabel: string;
	commitPluralLabel: string;
};

export const ContributorsList = ({ contributors, maxRows, showAllLabel, commitSingularLabel, commitPluralLabel }: Props) => {
	const [showAll, setShowAll] = useState(false);
	// One pill per row on the smallest screens, so anything beyond maxRows is hidden somewhere.
	const isTruncated = !showAll && contributors.length > maxRows;
	const isMoving = isTruncated && contributors.length >= maxRows * MIN_PILLS_PER_MOVING_ROW;
	const buttonClassName = HIDE_BUTTON_AT.filter(({ columns }) => contributors.length <= maxRows * columns)
		.map(({ hidden }) => hidden)
		.join(' ');

	const pills = contributors.map(({ id, name, commits, avatarUrl }) => (
		<li key={id} className="flex max-w-full">
			<PersonPill
				firstName={name}
				subline={`${commits} ${commits === 1 ? commitSingularLabel : commitPluralLabel}`}
				image={{ src: getAvatarSrc(avatarUrl), alt: '' }}
				href={`https://github.com/${name}`}
				external
			/>
		</li>
	));
	// Dealt out in turn, so every row starts with one of the people with the most commits
	const movingRows = Array.from({ length: maxRows }, (_, row) => pills.filter((_, index) => index % maxRows === row));

	return (
		<>
			{isMoving && (
				// As wide as the window, so the pills drift in and out at its edges
				<div className="relative left-1/2 flex w-screen -translate-x-1/2 flex-col gap-3 motion-reduce:hidden">
					{movingRows.map((row, index) => (
						<Marquee key={row[0].key} direction={index % 2 === 0 ? 'left' : 'right'} speed="slowest">
							<ul className="flex gap-3 pr-3">{row}</ul>
						</Marquee>
					))}
				</div>
			)}
			{/* Without motion, and once everyone is shown, the pills stand still */}
			<ul
				className={cn(
					'flex flex-wrap justify-center gap-3',
					isMoving && 'motion-safe:hidden',
					isTruncated && HIDE_AFTER_ROWS[maxRows],
				)}
			>
				{pills}
			</ul>
			{isTruncated && (
				<div className={`mt-10 flex justify-center ${buttonClassName}`}>
					<Button variant="outline" onClick={() => setShowAll(true)}>
						{showAllLabel}
					</Button>
				</div>
			)}
		</>
	);
};
