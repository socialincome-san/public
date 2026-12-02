import type { Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import { defaultLanguage, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { STORYBLOK_LAYOUT_PATH } from '@/lib/storyblok/storyblok-paths';
import { nowMs } from '@/lib/utils/now';
import { getStoryWithFallbackAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';
import { cacheLife } from 'next/cache';
import { getAnnouncement, isAnnouncementActive, type Announcement } from './announcement';
import { AnnouncementBanner } from './announcement-banner';
import { ANNOUNCEMENT_DISMISSED_STORAGE_KEY } from './announcement-dismissal';

type Props = {
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

// How long the `default` cache profile, which the Storyblok reads use, keeps a prerendered page.
const MAX_PAGE_AGE_SECONDS = 15 * 60;

/**
 * A prerendered page can only read the clock from a cache entry. No webhook fires when an announcement starts or
 * ends, so close to that moment the entry, and with it the page, lives only until then instead of 15 minutes.
 */
const getScheduleTime = async (startsAt: number | undefined, endsAt: number | undefined) => {
	'use cache';
	const time = nowMs();
	const nextChange = [startsAt, endsAt].find((change) => change !== undefined && change > time);
	const secondsLeft = nextChange === undefined ? MAX_PAGE_AGE_SECONDS : Math.ceil((nextChange - time) / 1000);
	cacheLife({ revalidate: Math.min(Math.max(secondsLeft, 60), MAX_PAGE_AGE_SECONDS) });

	return Promise.resolve(time);
};

// Runs while the browser reads the HTML, before React. Without it, a visitor who closed the announcement, or who gets
// a cached page after the end, would see it until the page is interactive and then watch the page jump.
const getHideBeforePaintScript = ({ id, endsAt }: Announcement) => {
	// As in `now()`, so the script and React agree where the time is fixed
	const time = process.env.NEXT_PUBLIC_FIXED_TIME ? nowMs() : 'Date.now()';
	const hasEnded = endsAt === undefined ? 'false' : `${time}>=${endsAt}`;
	const key = JSON.stringify(ANNOUNCEMENT_DISMISSED_STORAGE_KEY);

	return `(function(){var h=${hasEnded};try{h=h||localStorage.getItem(${key})===${JSON.stringify(id)}}catch(e){}if(h)document.documentElement.setAttribute('data-announcement-hidden','')})()`;
};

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

	const { startsAt, endsAt, dismissible } = announcement;
	const isScheduled = startsAt !== undefined || endsAt !== undefined;
	if (isScheduled && !isAnnouncementActive(announcement, await getScheduleTime(startsAt, endsAt))) {
		return null;
	}

	return (
		<>
			{(dismissible || endsAt !== undefined) && (
				<script dangerouslySetInnerHTML={{ __html: getHideBeforePaintScript(announcement) }} />
			)}
			<AnnouncementBanner
				announcement={announcement}
				labels={{ region: t('announcement.label'), dismiss: t('announcement.dismiss') }}
			/>
		</>
	);
};
