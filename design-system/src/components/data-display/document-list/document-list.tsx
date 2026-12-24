import { ArrowRightIcon, BadgeCheckIcon, DownloadIcon, FileTextIcon } from 'lucide-react';
import NextImage from 'next/image';
import NextLink from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { Button } from '../../actions/button/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../overlays/tool-tip/tool-tip';
import { AvatarStack } from '../avatar-stack/avatar-stack';
import { Badge } from '../badge/badge';
import { Card } from '../card/card';

type DocumentListGroupProps = {
	/** Without a title and tag, the group has no header */
	title?: ReactNode;
	/** Shown as a badge at the end of the header, e.g. what the documents of the group have in common */
	tag?: string;
	children: ReactNode;
	footer?: ReactNode;
};

export const DocumentListGroup = ({ title, tag, children, footer }: DocumentListGroupProps) => (
	<Card padding="none" elevation="soft">
		<section>
			{title !== undefined || tag ? (
				<div className="bg-muted/40 border-border flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-4 sm:px-6 sm:py-5">
					{title !== undefined ? <h3 className="text-foreground text-2xl font-semibold">{title}</h3> : null}
					{tag ? <Badge size="lg">{tag}</Badge> : null}
				</div>
			) : null}
			<ul className="@container/document-list">{children}</ul>
			{footer}
		</section>
	</Card>
);

type DocumentListGroupFooterProps = {
	message: ReactNode;
	linkLabel: string;
	linkHref: string;
	/** Shown as stacked avatars before the link, e.g. the people it leads to */
	linkPeople?: { name: string; avatarSrc?: string }[];
};

export const DocumentListGroupFooter = ({ message, linkLabel, linkHref, linkPeople = [] }: DocumentListGroupFooterProps) => (
	<div className="border-border text-muted-foreground flex flex-wrap items-center gap-1.5 border-t px-4 py-3.5 text-sm sm:px-6">
		<BadgeCheckIcon className="text-confirm size-4 shrink-0" strokeWidth={1.7} aria-hidden />
		<p className="min-w-0 flex-1">{message}</p>
		<div className="flex basis-full items-center gap-2 pl-5.5 sm:ml-auto sm:basis-auto sm:pl-0">
			{linkPeople.length > 0 ? (
				<AvatarStack size="xs" people={linkPeople.map((person) => ({ name: person.name, imageSrc: person.avatarSrc }))} />
			) : null}
			<NextLink
				href={linkHref}
				className="text-foreground hover:text-primary focus-visible:ring-ring inline-flex items-center gap-1 rounded-sm font-medium underline underline-offset-3 transition-colors focus-visible:ring-2 focus-visible:outline-none"
			>
				{linkLabel}
				<ArrowRightIcon className="size-3.5" aria-hidden />
			</NextLink>
		</div>
	</div>
);

type DocumentListAuthor = {
	name: string;
	// Shown instead of the full name when several authors don't fit on one line
	firstName: string;
	avatarSrc?: string;
	href?: string;
};

type DocumentListDownload = {
	label: string;
	// Shown instead of the label when the row is narrow, e.g. "EN" for "English"
	shortLabel?: string;
	href: string;
	ariaLabel: string;
	tooltip?: string;
	/** Replaces the download icon, e.g. on a link that opens a page */
	icon?: ReactNode;
};

type DocumentListItemProps = {
	title: string;
	thumbnailSrc?: string;
	/** Shown in place of the file icon while there is no thumbnail */
	icon?: ReactNode;
	/** Up to three authors */
	authors?: DocumentListAuthor[];
	note?: string;
	/** Shown as small badges next to the note */
	tags?: string[];
	/** Marks the document with a tick, e.g. approved; the label is read out and shown on hover */
	checkLabel?: string;
	downloads: DocumentListDownload[];
};

const authorLinkClassName =
	'text-foreground focus-visible:ring-ring rounded-sm hover:underline focus-visible:ring-2 focus-visible:outline-none';

const AuthorName = ({ author, shorten }: { author: DocumentListAuthor; shorten: boolean }) =>
	shorten ? (
		<>
			<span className="@sm/document:hidden">{author.firstName}</span>
			<span className="hidden @sm/document:inline">{author.name}</span>
		</>
	) : (
		author.name
	);

export const DocumentListItem = ({
	title,
	thumbnailSrc,
	icon,
	authors = [],
	note,
	tags = [],
	checkLabel,
	downloads,
}: DocumentListItemProps) => {
	const visibleAuthors = authors.slice(0, 3);
	const shortenNames = visibleAuthors.length > 1;

	return (
		<li className="border-border hover:bg-muted/50 grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-4 border-t px-4 py-4 transition-colors first:border-t-0 sm:px-6">
			<div className="bg-muted text-muted-foreground relative flex h-16 w-12 items-center justify-center overflow-hidden rounded-lg">
				{thumbnailSrc ? (
					<NextImage src={thumbnailSrc} alt="" fill sizes="48px" className="object-cover" />
				) : (
					(icon ?? <FileTextIcon className="size-5" aria-hidden />)
				)}
			</div>
			<div className="@container/document min-w-0 space-y-1">
				<p className="text-foreground text-base font-medium wrap-break-word">
					{title}
					{checkLabel ? (
						<span className="ml-1.5 inline-flex -translate-y-0.5 align-middle">
							<Tooltip>
								<TooltipTrigger asChild>
									<button
										type="button"
										aria-label={checkLabel}
										className="focus-visible:ring-ring inline-flex rounded-sm focus-visible:ring-2 focus-visible:outline-none"
									>
										<BadgeCheckIcon className="text-confirm size-4" strokeWidth={1.7} aria-hidden />
									</button>
								</TooltipTrigger>
								<TooltipContent sideOffset={8}>{checkLabel}</TooltipContent>
							</Tooltip>
						</span>
					) : null}
				</p>
				{visibleAuthors.length > 0 || note || tags.length > 0 ? (
					<div className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-sm">
						{visibleAuthors.length > 0 ? (
							<>
								<AvatarStack
									size="xs"
									people={visibleAuthors.map((author) => ({
										name: author.name,
										imageSrc: author.avatarSrc,
										href: author.href,
									}))}
								/>
								<span className="text-foreground">
									{visibleAuthors.map((author, index) => (
										<Fragment key={author.name}>
											{index > 0 ? ', ' : null}
											{author.href ? (
												<NextLink href={author.href} className={authorLinkClassName}>
													<AuthorName author={author} shorten={shortenNames} />
												</NextLink>
											) : (
												<AuthorName author={author} shorten={shortenNames} />
											)}
										</Fragment>
									))}
								</span>
							</>
						) : null}
						{visibleAuthors.length > 0 && note ? (
							<span className="hidden sm:inline" aria-hidden>
								·
							</span>
						) : null}
						{note ? <span>{note}</span> : null}
						{tags.map((tag) => (
							<Badge key={tag} size="sm">
								{tag}
							</Badge>
						))}
					</div>
				) : null}
			</div>
			<div className="flex flex-col items-end gap-2 @lg/document-list:flex-row @lg/document-list:flex-wrap @lg/document-list:justify-end">
				{downloads.map((download) => (
					<Button key={download.href} variant="outline" size="sm" asChild>
						<NextLink
							href={download.href}
							target="_blank"
							rel="noopener noreferrer"
							aria-label={download.ariaLabel}
							title={download.tooltip}
						>
							{download.icon ?? <DownloadIcon aria-hidden />}
							{download.shortLabel ? (
								<>
									<span className="@lg/document-list:hidden">{download.shortLabel}</span>
									<span className="hidden @lg/document-list:inline">{download.label}</span>
								</>
							) : (
								download.label
							)}
						</NextLink>
					</Button>
				))}
			</div>
		</li>
	);
};

type DocumentListEmptyProps = {
	message: ReactNode;
};

export const DocumentListEmpty = ({ message }: DocumentListEmptyProps) => (
	<Card padding="compact" elevation="soft">
		<p className="text-muted-foreground text-center text-sm">{message}</p>
	</Card>
);
