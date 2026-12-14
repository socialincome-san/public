import type { VolunteerOpportunity } from '@/generated/storyblok/types/109655/storyblok-components';
import { isRichTextDoc, storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import { getOptionCode, getStoryblokPeriodStatus } from '@/lib/storyblok/storyblok-utils';
import { HOURS_RANGE_REGEX } from '@/lib/utils/regex';
import type { ISbStoryData } from '@storyblok/js';

export type VolunteerOpportunityStory = ISbStoryData<VolunteerOpportunity>;

// A new story has no title until its first save
export const getVolunteerOpportunityTitle = ({ content, name }: Pick<VolunteerOpportunityStory, 'content' | 'name'>) =>
	content.title?.trim() || name;

export const isVolunteerOpportunityOpen = ({ postingStart, postingEnd }: VolunteerOpportunity, todayMs: number) =>
	getStoryblokPeriodStatus(postingStart, postingEnd, todayMs) === 'current';

// The first paragraph with text introduces the role, on the cards and in search results
export const getVolunteerOpportunitySummary = ({ text }: VolunteerOpportunity) =>
	(isRichTextDoc(text) ? text.content : [])
		.filter((node) => node.type === 'paragraph')
		.map(storyblokRichtextToPlainText)
		.find(Boolean) ?? '';

// The datasource also holds answers that are no number of hours, e.g. "On a break"
export const getVolunteerOpportunityHours = ({ timeCommitment }: VolunteerOpportunity) => {
	const hours = getOptionCode(timeCommitment);

	return HOURS_RANGE_REGEX.test(hours) ? hours : undefined;
};
