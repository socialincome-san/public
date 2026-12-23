import type { Layout } from '@/generated/storyblok/types/109655/storyblok-components';
import { getVisitorCountry } from '@/lib/geo/visitor-geo';
import { defaultLanguage, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import { PAGE_REVALIDATE_SECONDS } from '@/lib/result-cache';
import { STORYBLOK_LAYOUT_PATH } from '@/lib/storyblok/storyblok-paths';
import { nowMs } from '@/lib/utils/now';
import { getStoryWithFallbackAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { ISbStoryData } from '@storyblok/js';
import { getTranslations } from 'next-intl/server';
import { cacheLife } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { Suspense } from 'react';
import { getAnnouncements, isAnnouncementActive, type Announcement } from './announcement';
import { AnnouncementBanner } from './announcement-banner';
import { ANNOUNCEMENT_DISMISSED_STORAGE_KEY } from './announcement-dismissal';

type Props = {
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

// Next.js leaves a cache entry that expires sooner out of the prerendered page and renders it on every request.
const MIN_PRERENDERED_EXPIRE_SECONDS = 5 * 60;

/**
 * A prerendered page can only read the clock from a cache entry. No webhook fires when an announcement starts or
 * ends, so close to that moment the entry, and with it the page, lives only until then instead of the usual page age.
 *
 * An outdated page is still served once, while the next one is rendered. Past an end that page has an announcement
 * too many, which the browser hides. Past a start it lacks one, as it does past the end of one that stood above
 * another, so there it expires and the visitor waits for the next page instead.
 */
const getScheduleTime = async (windows: Pick<Announcement, 'startsAt' | 'endsAt'>[]) => {
	'use cache';
	const time = nowMs();
	const next = (changes: (number | undefined)[]) =>
		Math.min(...changes.flatMap((change) => (change !== undefined && change > time ? change : [])));
	const nextStart = next(windows.map(({ startsAt }) => startsAt));
	const nextChange = Math.min(nextStart, next(windows.map(({ endsAt }) => endsAt)));
	const secondsLeft = Number.isFinite(nextChange) ? Math.ceil((nextChange - time) / 1000) : PAGE_REVALIDATE_SECONDS;
	const lacksOneAfterwards = Number.isFinite(nextChange) && (nextChange === nextStart || windows.length > 1);
	cacheLife({
		revalidate: Math.min(Math.max(secondsLeft, 60), PAGE_REVALIDATE_SECONDS),
		...(lacksOneAfterwards ? { expire: Math.max(secondsLeft, MIN_PRERENDERED_EXPIRE_SECONDS) } : {}),
	});

	return Promise.resolve(time);
};

// Runs while the browser reads the HTML, before React. Without it, a visitor who closed the announcement, or who gets
// a cached page after the end, would see it until the page is interactive and then watch the page jump.
// What it compares comes from the attributes of its tag, so no value of an announcement is ever part of the code.
const HIDE_BEFORE_PAINT_SCRIPT =
	"(function(){var s=document.currentScript,e=s.getAttribute('data-ends-at'),h=e!==null&&(s.getAttribute('data-now')||Date.now())>=+e,i=s.getAttribute('data-id');try{h=h||i!==null&&i.split(' ').indexOf(localStorage.getItem(s.getAttribute('data-storage-key')))>-1}catch(x){}if(h)document.documentElement.setAttribute('data-announcement-hidden','')})()";

type Labels = { region: string; dismiss: string };

// `candidates`: all that can show in this place, so the page does not move when one replaces another.
// `closedWith`: those whose closing hides this one before the first paint.
const renderBar = (announcement: Announcement, labels: Labels, candidates = [announcement], closedWith = [announcement]) => {
	const { endsAt } = announcement;
	// Only one that can be closed is hidden for the visitors who closed it
	const closableIds = closedWith.flatMap(({ id, dismissible }) => (dismissible ? id : [])).join(' ');

	return (
		<>
			{(closableIds || endsAt !== undefined) && (
				<script
					data-storage-key={closableIds ? ANNOUNCEMENT_DISMISSED_STORAGE_KEY : undefined}
					data-id={closableIds || undefined}
					data-ends-at={endsAt}
					// As in `now()`, so the script and React agree where the time is fixed
					data-now={process.env.NEXT_PUBLIC_FIXED_TIME ? nowMs() : undefined}
					dangerouslySetInnerHTML={{ __html: HIDE_BEFORE_PAINT_SCRIPT }}
				/>
			)}
			<AnnouncementBanner
				announcement={announcement}
				alternatives={candidates.filter((candidate) => candidate !== announcement)}
				labels={labels}
			/>
		</>
	);
};

const isForEveryCountry = ({ countries }: Announcement) => countries.length === 0;

const isUnscheduled = ({ startsAt, endsAt }: Announcement) => startsAt === undefined && endsAt === undefined;

const upToFirst = (announcements: Announcement[], matches: (announcement: Announcement) => boolean) => {
	const index = announcements.findIndex(matches);

	return index === -1 ? announcements : announcements.slice(0, index + 1);
};

const BarForVisitor = async ({ announcements, labels }: { announcements: Announcement[]; labels: Labels }) => {
	const country = getVisitorCountry({ headers: await headers(), cookies: await cookies() });
	// The page around it can be older than the end of one of them. Read again, the next one shows right away.
	const time = nowMs();
	const announcement = announcements.find(
		(candidate) =>
			isAnnouncementActive(candidate, time) &&
			(isForEveryCountry(candidate) || (country !== null && candidate.countries.includes(country))),
	);

	return announcement ? renderBar(announcement, labels, announcements) : null;
};

/**
 * The announcements editors set in Storyblok (globals/layout › Announcements), above the header of public pages.
 * A visitor sees one: the first in the order of the editors that is running and meant for their country.
 */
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
	// Nothing below one that every country sees at any time can ever show, so its dates change no page
	const announcements = upToFirst(
		getAnnouncements(layout, defaultResult?.success ? defaultResult.data.content : layout, lang, currency),
		(announcement) => isForEveryCountry(announcement) && isUnscheduled(announcement),
	);
	const time = announcements.every(isUnscheduled)
		? undefined
		: await getScheduleTime(announcements.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })));
	const running = announcements.filter((announcement) => time === undefined || isAnnouncementActive(announcement, time));
	const candidates = upToFirst(running, isForEveryCountry);
	const [first] = candidates;
	if (!first) {
		return null;
	}
	const labels = { region: t('announcement.label'), dismiss: t('announcement.dismiss') };
	if (isForEveryCountry(first)) {
		return renderBar(first, labels);
	}

	// The country is known per request, not when the page is prerendered, so what it decides is added after the rest
	// of the page. Until then the page shows the announcement for every country, if one stands below: most visitors
	// keep it, and for the others the text changes instead of the whole page moving down: each bar leaves room for the
	// tallest of them. Without one for every country, the page does move.
	const forEveryCountry = candidates.find(isForEveryCountry);

	return (
		// A visitor who closed the one for their country gets it again, hidden. So what shows until then is hidden too.
		<Suspense fallback={forEveryCountry && renderBar(forEveryCountry, labels, candidates, candidates)}>
			<BarForVisitor announcements={candidates} labels={labels} />
		</Suspense>
	);
};
