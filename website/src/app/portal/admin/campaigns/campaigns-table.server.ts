import type { CampaignStory } from '@/components/storyblok/campaign/campaign.types';
import { getStoryblokCampaignLabel } from '@/components/storyblok/campaign/campaign.utils';
import type { ProgramStory } from '@/components/storyblok/program/program.types';
import { getProgramPortalSlug, getProgramTitle } from '@/components/storyblok/program/program.utils';
import { defaultCurrency, defaultLanguage, getWebsiteBasePath } from '@/lib/i18n/utils';
import { getCountryNameByCode } from '@/lib/types/country';
import type {
	CampaignPaginatedTableView,
	CampaignTableEntry,
	CampaignTableQuery,
	CampaignTableViewRow,
} from '@/modules/campaigns/campaign.types';

const compareNullableStrings = (left: string | null, right: string | null) => {
	return (left ?? '').localeCompare(right ?? '', undefined, { sensitivity: 'base' });
};

const compareRows = (left: CampaignTableViewRow, right: CampaignTableViewRow, sortBy?: string) => {
	switch (sortBy) {
		case 'id':
			return compareNullableStrings(left.id, right.id);
		case 'title':
			return compareNullableStrings(left.title, right.title);
		case 'country':
			return compareNullableStrings(left.country, right.country);
		case 'authorEmail':
			return compareNullableStrings(left.authorEmail, right.authorEmail);
		case 'currency':
			return compareNullableStrings(left.currency, right.currency);
		case 'amountCollected':
			return (left.amountCollected ?? -1) - (right.amountCollected ?? -1);
		case 'endDate':
			return left.endDate.getTime() - right.endDate.getTime();
		case 'isActive':
			return Number(left.isActive) - Number(right.isActive);
		case 'link':
			return compareNullableStrings(left.link, right.link);
		case 'programName':
			return compareNullableStrings(left.programName, right.programName);
		case 'createdAt':
		default:
			return left.createdAt.getTime() - right.createdAt.getTime();
	}
};

type CampaignSearchField = keyof Pick<
	CampaignTableViewRow,
	'id' | 'slug' | 'title' | 'authorEmail' | 'programName' | 'link'
>;

const matchesSearch = (row: CampaignTableViewRow, search: string, searchFields: CampaignSearchField[]) => {
	const normalizedSearch = search.trim().toLocaleLowerCase();
	if (!normalizedSearch) {
		return true;
	}

	return searchFields.some((field) => row[field]?.toLocaleLowerCase().includes(normalizedSearch));
};

const matchesFilters = (
	{ isActive, programId, country }: CampaignTableEntry,
	{ campaignStatus, programId: selectedProgramId, country: selectedCountry }: CampaignTableQuery,
) =>
	(!campaignStatus || campaignStatus === (isActive ? 'active' : 'inactive')) &&
	(!selectedProgramId || programId === selectedProgramId) &&
	(!selectedCountry || country === selectedCountry);

const toFilterOptions = (options: [value: string, label: string][]) =>
	[...new Map(options)]
		.map(([value, label]) => ({ value, label }))
		.toSorted((left, right) => left.label.localeCompare(right.label));

export const getCampaignTableView = (
	entries: CampaignTableEntry[],
	campaignStories: CampaignStory[],
	programStories: ProgramStory[],
	query: CampaignTableQuery,
	searchFields: CampaignSearchField[] = ['id', 'slug', 'title', 'authorEmail', 'programName', 'link'],
): CampaignPaginatedTableView => {
	const programStoryByPortalSlug = new Map(
		programStories.map((story) => [getProgramPortalSlug(story.content), story] as const),
	);
	const getProgramName = (programPortalSlug: string | null, programName: string | null) => {
		const programStory = programPortalSlug ? programStoryByPortalSlug.get(programPortalSlug) : undefined;

		return programStory ? getProgramTitle(programStory.content) : programName;
	};
	const filteredEntries = entries.filter((entry) => matchesFilters(entry, query));
	const rows = filteredEntries.map<CampaignTableViewRow>(({ programPortalSlug, ...entry }) => {
		return {
			...entry,
			title: getStoryblokCampaignLabel(campaignStories, entry),
			link: entry.slug ? `${getWebsiteBasePath(defaultLanguage, defaultCurrency)}/campaigns/${entry.slug}` : null,
			programName: getProgramName(programPortalSlug, entry.programName),
		};
	});
	const matchingRows = rows.filter((row) => matchesSearch(row, query.search, searchFields));
	const direction = query.sortBy && query.sortDirection === 'asc' ? 1 : -1;
	const sortedRows = matchingRows.sort((left, right) => direction * compareRows(left, right, query.sortBy));
	const offset = (query.page - 1) * query.pageSize;

	return {
		tableRows: sortedRows.slice(offset, offset + query.pageSize),
		totalCount: matchingRows.length,
		filterOptions: {
			programs: toFilterOptions(
				entries.map(({ programId, programPortalSlug, programName }) => [
					programId,
					getProgramName(programPortalSlug, programName) ?? programId,
				]),
			),
			countries: toFilterOptions(
				entries.flatMap(({ country }) => (country ? [[country, getCountryNameByCode(country)]] : [])),
			),
		},
	};
};
