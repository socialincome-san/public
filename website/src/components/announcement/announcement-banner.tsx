'use client';

import { OpenDonationWizardButton } from '@/components/donation-wizard/triggers/open-donation-wizard-button';
import { trackEvent } from '@/lib/analytics/analytics';
import { nowMs } from '@/lib/utils/now';
import { Button } from '@socialincome/design-system/actions/button/button';
import { AnnouncementBar } from '@socialincome/design-system/feedback/announcement-bar/announcement-bar';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useSyncExternalStore } from 'react';
import type { Announcement } from './announcement';
import { dismissAnnouncement, isAnnouncementDismissed, subscribeToAnnouncementDismissal } from './announcement-dismissal';

type Props = {
	announcement: Announcement;
	// Those that can take its place, which it leaves room for
	alternatives?: Announcement[];
	labels: { region: string; dismiss: string };
};

// These share the website layout but belong to people with an account or a survey link, not to visitors.
const EXCLUDED_PATH_SEGMENTS = new Set(['login', 'auth', 'dashboard', 'survey']);

// The longest delay `setTimeout` takes, about 24 days.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

// A cached page, or a tab left open, can outlive the end the server checked when it rendered the page.
const useHasEnded = (endsAt: number | undefined) =>
	useSyncExternalStore(
		useCallback(
			(onTimeout: () => void) => {
				let timeout: number | undefined;
				// An end further away is waited for in parts. After each, React reads the clock again.
				const wait = () => {
					const delay = endsAt === undefined ? 0 : endsAt - nowMs();
					if (delay > 0) {
						timeout = window.setTimeout(
							() => {
								onTimeout();
								wait();
							},
							Math.min(delay, MAX_TIMEOUT_MS),
						);
					}
				};
				wait();

				return () => window.clearTimeout(timeout);
			},
			[endsAt],
		),
		() => endsAt !== undefined && nowMs() >= endsAt,
		() => false,
	);

const subscribeToNothing = () => () => undefined;

// True while React takes over the markup of the server, false for everything it renders afterwards.
const useIsHydrating = () =>
	useSyncExternalStore(
		subscribeToNothing,
		() => false,
		() => true,
	);

const linkTarget = ({ newTab }: { newTab: boolean }) =>
	newTab ? { target: '_blank', rel: 'noopener noreferrer' } : undefined;

// Without links: for a bar that only takes up room
const renderPlainText = (segments: Announcement['text']) =>
	segments.map((segment, index) =>
		segment.bold ? <strong key={index}>{segment.text}</strong> : <span key={index}>{segment.text}</span>,
	);

// Not in a Suspense boundary of its own, as other readers of the pathname are: React adds the content of a boundary
// to the page after the rest, and an announcement that arrives late pushes the whole page down. `SiteAnnouncement`
// puts it in one only where the country of the visitor decides which announcement it is.
export const AnnouncementBanner = ({ announcement, alternatives = [], labels }: Props) => {
	const { id, style, text, mobileText, action, hideActionOnMobile, endsAt, dismissible } = announcement;
	// URL structure: /[lang]/[currency]/[page]
	const isExcludedPage = EXCLUDED_PATH_SEGMENTS.has(usePathname().split('/')[3] ?? '');
	// The server does not know what the visitor closed, so it renders the announcement
	const dismissed = useSyncExternalStore(
		subscribeToAnnouncementDismissal,
		() => isAnnouncementDismissed(id),
		() => false,
	);
	const ended = useHasEnded(endsAt);
	const isHydrating = useIsHydrating();

	// A closing counts only while it can be closed: editors may make the same announcement one every visitor must see
	if (isExcludedPage || (dismissible && dismissed) || ended) {
		return null;
	}

	const actionTarget = action?.type === 'donate' ? 'donation_form' : (action?.href ?? '');
	const track = (event: 'announcement_click' | 'announcement_dismiss', target: string) =>
		trackEvent(event, { banner_id: id, banner_style: style, link_target: target });

	const renderText = (segments: Announcement['text']) =>
		segments.map((segment, index) => {
			const content = segment.bold ? <strong>{segment.text}</strong> : segment.text;
			const { link } = segment;

			return link ? (
				<NextLink
					// The segments of a message never change order
					key={index}
					href={link.href}
					{...linkTarget(link)}
					onClick={() => track('announcement_click', link.href)}
				>
					{content}
				</NextLink>
			) : (
				<span key={index}>{content}</span>
			);
		});

	return (
		// Hidden by the script of `SiteAnnouncement` until React knows what the visitor closed. Only until then: the
		// script judged the announcement the page was loaded with, and its mark on <html> stays when another one follows.
		<div className={isHydrating ? 'in-data-announcement-hidden:hidden' : undefined}>
			<AnnouncementBar
				label={labels.region}
				variant={style}
				alternatives={
					alternatives.length > 0
						? alternatives.map((alternative, index) => (
								// Only what gives the bar its height: the text, a button of the same size and the close button
								<AnnouncementBar
									key={index}
									label={labels.region}
									action={
										alternative.action ? (
											<Button variant="outline" size="sm">
												{alternative.action.label}
											</Button>
										) : undefined
									}
									actionOnMobile={alternative.hideActionOnMobile ? 'hidden' : 'shown'}
									dismiss={alternative.dismissible ? { label: labels.dismiss, onClick: () => undefined } : undefined}
									mobileMessage={alternative.mobileText ? renderPlainText(alternative.mobileText) : undefined}
								>
									{renderPlainText(alternative.text)}
								</AnnouncementBar>
							))
						: undefined
				}
				action={
					action?.type === 'donate' ? (
						<OpenDonationWizardButton
							label={action.label}
							variant="outline"
							size="sm"
							onBeforeOpen={() => track('announcement_click', actionTarget)}
						/>
					) : action ? (
						<Button variant="outline" size="sm" asChild>
							<NextLink href={action.href} {...linkTarget(action)} onClick={() => track('announcement_click', actionTarget)}>
								{action.label}
							</NextLink>
						</Button>
					) : undefined
				}
				actionOnMobile={hideActionOnMobile ? 'hidden' : 'shown'}
				mobileMessage={mobileText ? renderText(mobileText) : undefined}
				dismiss={
					dismissible
						? {
								label: labels.dismiss,
								onClick: () => {
									track('announcement_dismiss', actionTarget);
									dismissAnnouncement(id);
								},
							}
						: undefined
				}
			>
				{renderText(text)}
			</AnnouncementBar>
		</div>
	);
};
