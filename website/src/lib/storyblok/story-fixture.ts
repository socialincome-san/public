import type { StoryblokAsset, StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import type { ISbStoryData } from '@storyblok/js';

// Fills the fields Storyblok always sends, so tests only spell out the ones they check.
export const createStoryFixture = <Content>(
	story: Partial<ISbStoryData<Content>> & Pick<ISbStoryData<Content>, 'content'>,
): ISbStoryData<Content> => ({
	alternates: [],
	created_at: '',
	full_slug: '',
	group_id: '',
	id: 0,
	lang: 'default',
	meta_data: null,
	name: '',
	parent_id: null,
	position: 0,
	published_at: null,
	slug: '',
	sort_by_date: null,
	tag_list: [],
	uuid: '',
	...story,
});

export const assetFixture: StoryblokAsset = {
	id: null,
	alt: null,
	name: '',
	title: null,
	focus: null,
	filename: null,
	fieldtype: 'asset',
};

export const richTextFixture: StoryblokRichTextDoc = { type: 'doc', content: [] };
