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
			(onEnd: () => void) => {
				const delay = endsAt === undefined ? 0 : endsAt - nowMs();
				if (delay <= 0 || delay > MAX_TIMEOUT_MS) {
					return () => undefined;
				}
				const timeout = window.setTimeout(onEnd, delay);

				return () => window.clearTimeout(timeout);
			},
			[endsAt],
		),
		() => endsAt !== undefined && nowMs() >= endsAt,
		() => false,
	);

const linkTarget = ({ newTab }: { newTab: boolean }) =>
	newTab ? { target: '_blank', rel: 'noopener noreferrer' } : undefined;

// Not in a Suspense boundary of its own, as other readers of the pathname are: React adds the content of a boundary
// to the page after the rest, and an announcement that arrives late pushes the whole page down.
export const AnnouncementBanner = ({ announcement, labels }: Props) => {
	const { id, style, text, action, endsAt, dismissible } = announcement;
	// URL structure: /[lang]/[currency]/[page]
	const isExcludedPage = EXCLUDED_PATH_SEGMENTS.has(usePathname().split('/')[3] ?? '');
	// The server does not know what the visitor closed, so it renders the announcement
	const dismissed = useSyncExternalStore(
		subscribeToAnnouncementDismissal,
		() => isAnnouncementDismissed(id),
		() => false,
	);
	const ended = useHasEnded(endsAt);

	if (isExcludedPage || dismissed || ended) {
		return null;
	}

	const actionTarget = action?.type === 'donate' ? 'donation_form' : (action?.href ?? '');
	const track = (event: 'announcement_click' | 'announcement_dismiss', target: string) =>
		trackEvent(event, { banner_id: id, banner_style: style, link_target: target });

	return (
		// Hidden by the script of `SiteAnnouncement` until React knows what the visitor closed.
		<div className="in-data-announcement-hidden:hidden">
			<AnnouncementBar
				label={labels.region}
				variant={style}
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
				{text.map((segment, index) => {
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
				})}
			</AnnouncementBar>
		</div>
	);
};
