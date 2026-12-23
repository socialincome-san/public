import type {
	VolunteerOpportunity,
	VolunteerOpportunityGrid,
} from '@/generated/storyblok/types/109655/storyblok-components';
import { isRichTextDoc, storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import { getOptionCode, getRelationUuid, getStoryblokPeriodStatus } from '@/lib/storyblok/storyblok-utils';
import { HOURS_RANGE_REGEX } from '@/lib/utils/regex';
import type { ISbStoryData } from '@storyblok/js';

export type VolunteerOpportunityStory = ISbStoryData<VolunteerOpportunity>;

export type VolunteerOpeningFilter =
	{ by: 'circle'; circle: string } | { by: 'person'; personUuid: string } | { by: 'countryOffice'; isoCode: string };

// A new story has no title until its first save
export const getVolunteerOpportunityTitle = ({ content, name }: Pick<VolunteerOpportunityStory, 'content' | 'name'>) =>
	content.title?.trim() || name;

export const isVolunteerOpportunityOpen = ({ postingStart, postingEnd }: VolunteerOpportunity, todayMs: number) =>
	getStoryblokPeriodStatus(postingStart, postingEnd, todayMs) === 'current';

// An empty choice lists nothing; compared as it is, it would list the openings that leave the field empty
const matchesVolunteerOpeningFilter = (content: VolunteerOpportunity, filter: VolunteerOpeningFilter) => {
	switch (filter.by) {
		case 'circle':
			// The circle the volunteer joins; the circle that does the onboarding only helps to start
			return filter.circle !== '' && getOptionCode(content.circle) === filter.circle;
		case 'person':
			return filter.personUuid !== '' && getRelationUuid(content.directColleague) === filter.personUuid;
		case 'countryOffice':
			return filter.isoCode !== '' && getOptionCode(content.countryOffice) === filter.isoCode;
	}
};

// The choice an editor makes in the openings block; only the field of the chosen kind counts
export const getVolunteerOpeningFilter = ({
	filterBy,
	filterCircle,
	filterPerson,
	filterCountryOffice,
}: Pick<VolunteerOpportunityGrid, 'filterBy' | 'filterCircle' | 'filterPerson' | 'filterCountryOffice'>):
	VolunteerOpeningFilter | undefined => {
	switch (filterBy) {
		case 'circle':
			return { by: 'circle', circle: getOptionCode(filterCircle) };
		case 'person':
			return { by: 'person', personUuid: getRelationUuid(filterPerson) ?? '' };
		case 'countryOffice':
			return { by: 'countryOffice', isoCode: getOptionCode(filterCountryOffice) };
		default:
			return undefined;
	}
};

export const getOpenVolunteerOpportunities = (
	opportunities: VolunteerOpportunityStory[],
	todayMs: number,
	filter?: VolunteerOpeningFilter,
) =>
	opportunities.filter(
		({ content }) =>
			isVolunteerOpportunityOpen(content, todayMs) && (!filter || matchesVolunteerOpeningFilter(content, filter)),
	);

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
