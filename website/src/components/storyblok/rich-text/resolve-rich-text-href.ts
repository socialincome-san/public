import { mainWebsiteLanguages } from '@/lib/i18n/utils';
import {
	getWebsitePathTailFromStoryblokSlug,
	STORYBLOK_PAGES_FOLDER,
	STORYBLOK_VOLUNTEER_OPPORTUNITIES_FOLDER,
} from '@/lib/storyblok/storyblok-paths';

// A story link holds the Storyblok path, with the language folder in translated content (de/pages/transparency)
const STORY_LINK = new RegExp(
	`^(?:https?://(?:www\\.)?socialincome\\.org)?/?((?:(?:${mainWebsiteLanguages.join('|')})/)?(?:${STORYBLOK_PAGES_FOLDER}|${STORYBLOK_VOLUNTEER_OPPORTUNITIES_FOLDER})/.*)$`,
);

/** The href of a rich text link. Story links get the page's own language and currency, so they need no redirect. */
export const resolveRichTextHref = (href: string, websiteBasePath: string, linktype?: string) => {
	if (linktype === 'email') {
		return /^mailto:/i.test(href) ? href : `mailto:${href}`;
	}
	const storyblokSlug = STORY_LINK.exec(href)?.[1];
	if (!storyblokSlug) {
		return href;
	}
	const pathTail = getWebsitePathTailFromStoryblokSlug(storyblokSlug);

	return pathTail ? `${websiteBasePath}/${pathTail}` : websiteBasePath;
};
