import type { ArticleType, Person, VolunteerOpportunity } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency } from '@/lib/i18n/utils';
import type { PersonAssessment, PersonContribution, PersonDocument } from '@/modules/community/community.types';
import type { GithubPullRequestContributions } from '@/modules/github/github.types';
import type { ResolvedArticle } from '@/modules/storyblok-content/storyblok-content.types';
import type { ISbStoryData } from '@storyblok/js';

export type JournalArticle = ResolvedArticle;
export type JournalPerson = Person;

export type JournalBreadcrumbLink = {
	label: string;
	href: string;
};

type JournalOverviewFilter = {
	tagSlug?: string;
	articleTypeSlug?: string;
};

type JournalOverviewLabels = {
	homeLabel: string;
	journalLabel: string;
	overviewTitle: string;
	overviewDescription: string;
};

export type JournalOverviewRequest = {
	lang: string;
	currency: WebsiteCurrency;
	labels: JournalOverviewLabels;
	filter?: JournalOverviewFilter;
};

export type JournalPersonPageRequest = Pick<JournalPageRequest, 'lang' | 'currency' | 'slug'>;

export type JournalPageRequest = {
	lang: string;
	currency: WebsiteCurrency;
	slug: string;
	// Label of the page above this one in the breadcrumbs
	parentLabel: string;
	homeLabel: string;
};

export type JournalArticlesSummary = {
	count: number;
	// The newest distinct authors, at most three
	latestAuthors: { name: string; avatarSrc?: string }[];
};

export type JournalOverviewPageData = {
	articles: ISbStoryData<JournalArticle>[];
	articleTypes: ISbStoryData<ArticleType>[];
	// What the unfiltered journal and each article type lists, whichever filter is active
	allArticlesSummary: JournalArticlesSummary;
	articleTypeSummaries: Record<string, JournalArticlesSummary>;
	showMoreArticlesLink: boolean;
	pageTitle: string;
	pageDescription?: string;
	activeTagSlug?: string;
	activeArticleTypeSlug?: string;
	journalPath: string;
	pathname: string;
	breadcrumbs: JournalBreadcrumbLink[];
};

export type JournalArticleAuthor = {
	person: ISbStoryData<Person>;
	articleCount: number;
};

export type JournalArticlePageData = {
	story: ISbStoryData<JournalArticle>;
	authors: JournalArticleAuthor[];
	relatedArticles: ISbStoryData<JournalArticle>[];
	breadcrumbs: JournalBreadcrumbLink[];
	roleLabels: Record<string, string>;
	circleLabels: Record<string, string>;
};

export type JournalPersonPageData = {
	person: ISbStoryData<Person>;
	articles: ISbStoryData<JournalArticle>[];
	showMoreArticlesLink: boolean;
	pathname: string;
	// The people before and after this one
	neighbors: { previous: ISbStoryData<Person>; next: ISbStoryData<Person> } | null;
	// Volunteers and staff marked active, people who left are not counted
	activePeopleCount: number;
	roleLabels: Record<string, string>;
	circleLabels: Record<string, string>;
	projectLabels: Record<string, string>;
	workStyleLabels: Record<string, string>;
	contributions: PersonContribution[];
	assessments: PersonAssessment[];
	codeContributions: GithubPullRequestContributions;
	documents: PersonDocument[];
	otherPersons: ISbStoryData<Person>[];
	// The openings that name the person as direct colleague, whatever their posting period
	volunteerOpportunities: ISbStoryData<VolunteerOpportunity>[];
	// By university uuid: the active and former volunteers linked to it
	universityVolunteerCounts: Record<string, number>;
};

export const JOURNAL_CACHE_TAG = 'journal';
