import type { Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import { defaultLanguage, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { STORYBLOK_LAYOUT_PATH } from '@/lib/storyblok/storyblok-paths';
import { nowMs } from '@/lib/utils/now';
import { getStoryWithFallbackAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';
import { cacheLife } from 'next/cache';
import { getAnnouncement, isAnnouncementActive } from './announcement';
import { AnnouncementBanner } from './announcement-banner';
import { ANNOUNCEMENT_DISMISSED_STORAGE_KEY } from './announcement-dismissal';

type Props = {
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

// How long the `default` cache profile, which the Storyblok reads use, keeps a prerendered page.
const MAX_PAGE_AGE_SECONDS = 15 * 60;

// Next.js leaves a cache entry that expires sooner out of the prerendered page and renders it on every request.
const MIN_PRERENDERED_EXPIRE_SECONDS = 5 * 60;

/**
 * A prerendered page can only read the clock from a cache entry. No webhook fires when an announcement starts or
 * ends, so close to that moment the entry, and with it the page, lives only until then instead of 15 minutes.
 *
 * An outdated page is still served once, while the next one is rendered. Past the end that page has an announcement
 * too many, which the browser hides. Past the start it lacks one, so there it expires and the visitor waits for the
 * next page instead.
 */
const getScheduleTime = async (startsAt: number | undefined, endsAt: number | undefined) => {
	'use cache';
	const time = nowMs();
	const nextChange = [startsAt, endsAt].find((change) => change !== undefined && change > time);
	const secondsLeft = nextChange === undefined ? MAX_PAGE_AGE_SECONDS : Math.ceil((nextChange - time) / 1000);
	cacheLife({
		revalidate: Math.min(Math.max(secondsLeft, 60), MAX_PAGE_AGE_SECONDS),
		...(startsAt !== undefined && startsAt > time ? { expire: Math.max(secondsLeft, MIN_PRERENDERED_EXPIRE_SECONDS) } : {}),
	});

	return Promise.resolve(time);
};

// Runs while the browser reads the HTML, before React. Without it, a visitor who closed the announcement, or who gets
// a cached page after the end, would see it until the page is interactive and then watch the page jump.
// What it compares comes from the attributes of its tag, so no value of an announcement is ever part of the code.
const HIDE_BEFORE_PAINT_SCRIPT =
	"(function(){var s=document.currentScript,e=s.getAttribute('data-ends-at'),h=e!==null&&(s.getAttribute('data-now')||Date.now())>=+e,i=s.getAttribute('data-id');try{h=h||i!==null&&localStorage.getItem(s.getAttribute('data-storage-key'))===i}catch(x){}if(h)document.documentElement.setAttribute('data-announcement-hidden','')})()";

/** The announcement editors set in Storyblok (globals/layout › Announcement), above the header of public pages. */
export const SiteAnnouncement = async ({ lang, currency }: Props) => {
	const getLayout = (language: WebsiteLanguage) =>
		getStoryWithFallbackAction<ISbStoryData<Layout>>({ storyPath: STORYBLOK_LAYOUT_PATH, language });
	const [t, result, defaultResult] = await Promise.all([
		getTranslations('website-common'),
		getLayout(lang),
		lang === defaultLanguage ? undefined : getLayout(defaultLanguage),
	]);
	if (!result.success) {
		return null;
	}

	const layout = result.data.content;
	const announcement = getAnnouncement(layout, defaultResult?.success ? defaultResult.data.content : layout, lang, currency);
	if (!announcement) {
		return null;
	}

	const { id, startsAt, endsAt, dismissible } = announcement;
	const isScheduled = startsAt !== undefined || endsAt !== undefined;
	if (isScheduled && !isAnnouncementActive(announcement, await getScheduleTime(startsAt, endsAt))) {
		return null;
	}

	return (
		<>
			{(dismissible || endsAt !== undefined) && (
				<script
					// Only one that can be closed is hidden for the visitors who closed it
					data-storage-key={dismissible ? ANNOUNCEMENT_DISMISSED_STORAGE_KEY : undefined}
					data-id={dismissible ? id : undefined}
					data-ends-at={endsAt}
					// As in `now()`, so the script and React agree where the time is fixed
					data-now={process.env.NEXT_PUBLIC_FIXED_TIME ? nowMs() : undefined}
					dangerouslySetInnerHTML={{ __html: HIDE_BEFORE_PAINT_SCRIPT }}
				/>
			)}
			<AnnouncementBanner
				announcement={announcement}
				labels={{ region: t('announcement.label'), dismiss: t('announcement.dismiss') }}
			/>
		</>
	);
};
