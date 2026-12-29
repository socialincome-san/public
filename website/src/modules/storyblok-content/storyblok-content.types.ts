import type { Article, Gallery, Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokAsset, StoryblokMultilink, StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import type { ISbStoryData } from '@storyblok/js';

export type { ResolvedArticle } from '@/lib/storyblok/storyblok-article';

// Mirrors the `event` content type in Storyblok. Replace it with the generated type the next time the Storyblok
// types are regenerated. A relation stays a bare uuid while its story is unpublished.
export type EventContent = {
	title: string;
	// A string in stories from before the field became rich text
	description?: StoryblokRichtext | string;
	// Without an offset: UTC, as all date fields of the space
	start: string;
	end?: string;
	allDay?: boolean;
	// The whole line, city included: "Progr, Bern"
	place?: string;
	// The short form for the small card: "Bern"
	city?: string;
	// An ISO code from the `countries` datasource
	country?: number | string;
	attendance?: '' | 'in-person' | 'online' | 'hybrid';
	// From before `attendance`, and read while that is empty: hybrid with a place, online without one
	online?: boolean;
	image?: StoryblokAsset;
	people?: (ISbStoryData<Person> | string)[];
	// One name per line
	guests?: string;
	gallery?: ISbStoryData<Gallery> | string;
	agenda?: StoryblokAsset;
	journalArticle?: ISbStoryData<Article> | string;
	hangout?: boolean;
	winners?: (ISbStoryData<Person> | string)[];
	// Not shown on the event: counted on the person's page
	organizers?: (ISbStoryData<Person> | string)[];
	openToEveryone?: boolean;
	// Number fields arrive as text; empty means no price, 0 means free
	price?: string | number;
	currency?: '' | 'CHF' | 'EUR' | 'USD';
	signUpLink?: StoryblokMultilink;
	component: 'event';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

export type StoryTitleData = {
	name?: string;
	translated_slugs?: unknown[] | null;
	content?: {
		component?: string;
		title?: string;
		isoCode?: number | string;
	};
};

export type StoryblokPublishedLink = {
	uuid: string;
	slug: string;
	name?: string;
	is_folder: boolean;
	published: boolean;
	alternates?: {
		lang: string;
		path: string;
		name: string | null;
		published: boolean | null;
		translated_slug: string;
	}[];
};

export const STORYBLOK_CACHE_TAG = 'storyblok';
