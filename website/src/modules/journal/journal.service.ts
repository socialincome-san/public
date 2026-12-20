import type { Person } from '@/generated/storyblok/types/109655/storyblok-components';
import { defaultLanguage, type WebsiteCurrency } from '@/lib/i18n/utils';
import { resultFail, resultOk, type Result } from '@/lib/result';
import type { JournalRssArticle } from '@/lib/storyblok/journal-rss';
import { getPersonNeighbors } from '@/lib/storyblok/person-neighbors';
import { getWebsitePublicPath } from '@/lib/storyblok/storyblok-paths';
import {
	createWebsiteJournalArticleLink,
	createWebsiteJournalArticleTypeLink,
	createWebsiteJournalPath,
	createWebsiteJournalTagLink,
	createWebsitePersonLink,
	getArticleAuthors,
	getArticleTitle,
	getArticleTypeLabel,
	getPersonAvatarSrc,
	getPersonDisplayName,
	getRelationUuid,
	groupVolunteersByUniversity,
	toStringArray,
} from '@/lib/storyblok/storyblok-utils';
import * as community from '@/modules/community/community.cache';
import * as github from '@/modules/github/github.cache';
import * as storyblokContent from '@/modules/storyblok-content/storyblok-content.cache';
import type { ISbStoryData } from '@storyblok/js';
import type {
	JournalArticle,
	JournalArticlePageData,
	JournalArticlesSummary,
	JournalBreadcrumbLink,
	JournalOverviewPageData,
	JournalOverviewRequest,
	JournalPageRequest,
	JournalPerson,
	JournalPersonPageData,
	JournalPersonPageRequest,
} from './journal.types';

const JOURNAL_RELATED_ARTICLES_COUNT = 3;
const OTHER_PERSONS_COUNT = 8;
const LATEST_AUTHORS_COUNT = 3;
// The shared byline of the team is no person, so it is not shown as one of the faces behind the articles
const TEAM_AUTHOR_SLUG = 'team';

// Expects the articles newest first
const summarizeArticles = (articles: ISbStoryData<JournalArticle>[]): JournalArticlesSummary => {
	const authors = new Map<string, ISbStoryData<Person>>();
	for (const author of articles.flatMap((article) => getArticleAuthors(article.content))) {
		if (author.slug !== TEAM_AUTHOR_SLUG && !authors.has(author.uuid)) {
			authors.set(author.uuid, author);
		}
	}

	return {
		count: articles.length,
		latestAuthors: [...authors.values()].slice(0, LATEST_AUTHORS_COUNT).map((author) => ({
			name: getPersonDisplayName(author),
			avatarSrc: getPersonAvatarSrc(author) ?? undefined,
		})),
	};
};

// The same lists a visitor gets without a filter and for each article type, so the numbers match
const getArticleSummaries = async (lang: string, articleTypes: JournalOverviewPageData['articleTypes']) => {
	const [overviewResult, ...articleTypeResults] = await Promise.all([
		storyblokContent.getOverviewArticles(lang),
		...articleTypes.map((articleType) => storyblokContent.getArticlesByArticleType(articleType.uuid, lang)),
	]);

	return {
		allArticlesSummary: summarizeArticles(overviewResult.success ? overviewResult.data : []),
		articleTypeSummaries: Object.fromEntries(
			articleTypes.map((articleType, index) => {
				const result = articleTypeResults[index];

				return [articleType.slug, summarizeArticles(result?.success ? result.data : [])];
			}),
		),
	};
};

// Active volunteers with a portrait, those sharing a circle with the person first
const pickOtherPersons = (person: ISbStoryData<Person>, persons: ISbStoryData<Person>[]) => {
	const circles = new Set(toStringArray(person.content.activeCircleMember));
	const candidates = persons.filter(
		(other) => other.uuid !== person.uuid && other.content.volunteerStatus === 'active' && getPersonAvatarSrc(other),
	);
	const sharesCircle = (other: ISbStoryData<Person>) =>
		toStringArray(other.content.activeCircleMember).some((circle) => circles.has(circle));

	return [...candidates.filter(sharesCircle), ...candidates.filter((other) => !sharesCircle(other))].slice(
		0,
		OTHER_PERSONS_COUNT,
	);
};

export const getJournalOverviewPageData = async (
	request: JournalOverviewRequest,
): Promise<Result<JournalOverviewPageData>> => {
	try {
		const { lang, currency, labels, filter } = request;
		const journalPath = createWebsiteJournalPath(lang, currency);
		const pathname = buildJournalOverviewPathname(journalPath, filter);
		const articleTypesResult = await storyblokContent.getOverviewArticleTypes(lang);
		const articleTypes = articleTypesResult.success ? articleTypesResult.data : [];
		const summaries = await getArticleSummaries(lang, articleTypes);

		if (filter?.tagSlug) {
			const tagResult = await storyblokContent.getTag(filter.tagSlug, lang);
			if (!tagResult.success) {
				return resultFail('Journal tag not found', tagResult.status);
			}
			const articlesResult = await storyblokContent.getArticlesByTag(tagResult.data.uuid, lang);
			const articles = articlesResult.success ? articlesResult.data : [];
			const totalInDefault = await getDefaultLanguageCount(lang, articles.length, () =>
				storyblokContent.getArticleCountByTagForDefaultLang(tagResult.data.uuid),
			);

			return resultOk({
				articles,
				articleTypes,
				...summaries,
				showMoreArticlesLink: totalInDefault > articles.length,
				pageTitle: tagResult.data.content.value,
				pageDescription: tagResult.data.content.description?.trim(),
				activeTagSlug: filter.tagSlug,
				journalPath,
				pathname,
				breadcrumbs: buildJournalOverviewBreadcrumbs(labels, journalPath, lang, currency, {
					label: tagResult.data.content.value,
					href: createWebsiteJournalTagLink(filter.tagSlug, lang, currency),
				}),
			});
		}

		if (filter?.articleTypeSlug) {
			const articleTypeResult = await storyblokContent.getArticleType(filter.articleTypeSlug, lang);
			if (!articleTypeResult.success) {
				return resultFail('Journal article type not found', articleTypeResult.status);
			}
			const articleType = articleTypeResult.data;
			const articlesResult = await storyblokContent.getArticlesByArticleType(articleType.uuid, lang);
			const articles = articlesResult.success ? articlesResult.data : [];
			const totalInDefault = await getDefaultLanguageCount(lang, articles.length, () =>
				storyblokContent.getArticleCountByArticleTypeForDefaultLang(articleType.uuid),
			);
			const articleTypeLabel = getArticleTypeLabel(articleType);

			return resultOk({
				articles,
				articleTypes,
				...summaries,
				showMoreArticlesLink: totalInDefault > articles.length,
				pageTitle: articleTypeLabel,
				pageDescription: articleType.content.description?.trim(),
				activeArticleTypeSlug: filter.articleTypeSlug,
				journalPath,
				pathname,
				breadcrumbs: buildJournalOverviewBreadcrumbs(labels, journalPath, lang, currency, {
					label: articleTypeLabel,
					href: createWebsiteJournalArticleTypeLink(filter.articleTypeSlug, lang, currency),
				}),
			});
		}

		const articlesResult = await storyblokContent.getOverviewArticles(lang);
		const articles = articlesResult.success ? articlesResult.data : [];
		const totalInDefault = await getDefaultLanguageCount(lang, articles.length, () =>
			storyblokContent.getOverviewArticlesCountForDefaultLang(),
		);

		return resultOk({
			articles,
			articleTypes,
			...summaries,
			showMoreArticlesLink: totalInDefault > articles.length,
			pageTitle: labels.overviewTitle,
			pageDescription: labels.overviewDescription,
			journalPath,
			pathname,
			breadcrumbs: buildJournalOverviewBreadcrumbs(labels, journalPath, lang, currency),
		});
	} catch (error) {
		console.error('Could not load journal overview', { error });

		return resultFail('Could not load journal overview');
	}
};

export const getJournalArticlePageData = async (request: JournalPageRequest): Promise<Result<JournalArticlePageData>> => {
	try {
		const { lang, currency, slug, parentLabel, homeLabel } = request;
		const articleResult = await storyblokContent.getArticle(lang, slug);
		if (!articleResult.success) {
			return resultFail('Journal article not found', articleResult.status);
		}
		const story = articleResult.data;
		const authors = getArticleAuthors(story.content);
		const [relatedResult, roleLabelsResult, circleLabelsResult, articleCountsResult] = await Promise.all([
			storyblokContent.getRelativeArticles(
				authors.map((author) => author.uuid),
				story.id,
				story.content.tags?.map((tag) => tag.uuid) ?? [],
				lang,
				JOURNAL_RELATED_ARTICLES_COUNT,
			),
			storyblokContent.getPrimaryRoleLabels(lang),
			storyblokContent.getCircleLabels(lang),
			getJournalAuthorArticleCounts(authors.map((author) => author.uuid)),
		]);
		const articleCounts = articleCountsResult.success ? articleCountsResult.data : {};
		const journalPath = createWebsiteJournalPath(lang, currency);

		return resultOk({
			story,
			authors: authors.map((person) => ({ person, articleCount: articleCounts[person.uuid] ?? 0 })),
			relatedArticles: relatedResult.success ? relatedResult.data : [],
			roleLabels: roleLabelsResult.success ? roleLabelsResult.data : {},
			circleLabels: circleLabelsResult.success ? circleLabelsResult.data : {},
			breadcrumbs: buildJournalArticleBreadcrumbs(
				homeLabel,
				parentLabel,
				journalPath,
				getArticleTitle(story),
				createWebsiteJournalArticleLink(slug, lang, currency),
				lang,
				currency,
			),
		});
	} catch (error) {
		console.error('Could not load journal article', { error });

		return resultFail('Could not load journal article');
	}
};

export const getJournalAuthorArticleCounts = async (authorIds: string[]): Promise<Result<Record<string, number>>> => {
	const results = await Promise.all(
		authorIds.map(async (authorId) => ({
			authorId,
			result: await storyblokContent.getArticleCountByAuthorForDefaultLang(authorId),
		})),
	);
	const counts: Record<string, number> = {};
	for (const { authorId, result } of results) {
		if (!result.success) {
			return resultFail('Could not load author article counts');
		}
		counts[authorId] = result.data;
	}

	return resultOk(counts);
};

export const getJournalPersonPageData = async (
	request: JournalPersonPageRequest,
): Promise<Result<JournalPersonPageData>> => {
	try {
		const { lang, currency, slug } = request;
		const personResult = await storyblokContent.getPerson(slug, lang);
		if (!personResult.success) {
			return resultFail('Journal person not found', personResult.status);
		}
		const person = personResult.data;
		const githubName = person.content.githubName?.trim();
		const [
			articlesResult,
			roleLabelsResult,
			circleLabelsResult,
			projectLabelsResult,
			workStyleLabelsResult,
			personsResult,
			contributionsResult,
			assessmentsResult,
			codeContributionsResult,
			documentsResult,
			volunteerOpportunitiesResult,
		] = await Promise.all([
			storyblokContent.getArticlesByAuthor(person.uuid, lang),
			storyblokContent.getPrimaryRoleLabels(lang),
			storyblokContent.getCircleLabels(lang),
			storyblokContent.getProjectLabels(lang),
			storyblokContent.getWorkStyleLabels(lang),
			storyblokContent.getAllPersons(lang),
			community.getPersonContributions(person.uuid, lang, currency),
			community.getPersonAssessments(person.uuid, lang, currency),
			githubName ? github.getPullRequestContributions(githubName) : null,
			community.getPersonDocuments(person.uuid, lang),
			storyblokContent.getVolunteerOpportunities(lang),
		]);
		const articles = articlesResult.success ? articlesResult.data : [];
		const roleLabels = roleLabelsResult.success ? roleLabelsResult.data : {};
		const circleLabels = circleLabelsResult.success ? circleLabelsResult.data : {};
		const totalInDefault = await getDefaultLanguageCount(lang, articles.length, () =>
			storyblokContent.getArticleCountByAuthorForDefaultLang(person.uuid),
		);
		const persons = personsResult.success ? personsResult.data : [];
		// Nobody can work with someone who left
		const volunteerOpportunities =
			volunteerOpportunitiesResult.success && person.content.volunteerStatus !== 'inactive'
				? volunteerOpportunitiesResult.data.filter(({ content }) => getRelationUuid(content.directColleague) === person.uuid)
				: [];
		// Previous and next step through the same people the "See all" count covers
		const navigablePersons = persons.filter(
			(other) => other.uuid === person.uuid || other.content.volunteerStatus === 'active',
		);

		return resultOk({
			person,
			articles,
			showMoreArticlesLink: totalInDefault > articles.length,
			pathname: createWebsitePersonLink(slug, lang, currency),
			neighbors: getPersonNeighbors(navigablePersons, person.uuid, lang),
			activePeopleCount: persons.filter((other) => other.content.volunteerStatus === 'active').length,
			roleLabels,
			circleLabels,
			projectLabels: projectLabelsResult.success ? projectLabelsResult.data : {},
			workStyleLabels: workStyleLabelsResult.success ? workStyleLabelsResult.data : {},
			contributions: contributionsResult.success ? contributionsResult.data : [],
			assessments: assessmentsResult.success ? assessmentsResult.data : [],
			codeContributions: codeContributionsResult?.success ? codeContributionsResult.data : { total: 0, items: [] },
			documents: documentsResult.success ? documentsResult.data : [],
			otherPersons: pickOtherPersons(person, persons),
			volunteerOpportunities,
			universityVolunteerCounts: Object.fromEntries(
				Object.entries(groupVolunteersByUniversity(persons)).map(([uuid, volunteers]) => [uuid, volunteers.length]),
			),
		});
	} catch (error) {
		console.error('Could not load journal person', { error });

		return resultFail('Could not load journal person');
	}
};

export const getJournalArticle = async (language: string, slug: string): Promise<Result<ISbStoryData<JournalArticle>>> => {
	try {
		const result = await storyblokContent.getArticle(language, slug);

		return result.success ? result : resultFail('Journal article not found', result.status);
	} catch (error) {
		console.error('Could not load journal article', { error });

		return resultFail('Could not load journal article');
	}
};

export const getJournalPerson = async (language: string, slug: string): Promise<Result<ISbStoryData<JournalPerson>>> => {
	try {
		const result = await storyblokContent.getPerson(slug, language);

		return result.success ? result : resultFail('Journal person not found', result.status);
	} catch (error) {
		console.error('Could not load journal person', { error });

		return resultFail('Could not load journal person');
	}
};

export const getLatestJournalArticles = async (language: string): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	try {
		const result = await storyblokContent.getLatestJournalArticles(language);

		return result.success ? result : resultFail('Could not load journal articles', result.status);
	} catch (error) {
		console.error('Could not load journal articles', { error });

		return resultFail('Could not load journal articles');
	}
};

export const getPublishedJournalArticles = async (language: string): Promise<Result<JournalRssArticle[]>> => {
	try {
		const result = await storyblokContent.getPublishedJournalArticles(language);

		return result.success ? result : resultFail('Could not load journal articles', result.status);
	} catch (error) {
		console.error('Could not load published journal articles', { error });

		return resultFail('Could not load journal articles');
	}
};

export const getJournalArticlesByUuids = async (
	language: string,
	articleUuids: string[],
): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	try {
		const result = await storyblokContent.getArticlesByUuids(language, articleUuids);

		return result.success ? result : resultFail('Could not load journal articles', result.status);
	} catch (error) {
		console.error('Could not load journal articles', { error });

		return resultFail('Could not load journal articles');
	}
};

export const getJournalArticlesByTag = async (
	language: string,
	tagUuid: string,
): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	try {
		const result = await storyblokContent.getLatestArticlesByTag(tagUuid, language);

		return result.success ? result : resultFail('Could not load journal articles', result.status);
	} catch (error) {
		console.error('Could not load journal articles by tag', { error });

		return resultFail('Could not load journal articles');
	}
};

export const getJournalArticlesByArticleType = async (
	language: string,
	articleTypeUuid: string,
): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	try {
		const result = await storyblokContent.getLatestArticlesByArticleType(articleTypeUuid, language);

		return result.success ? result : resultFail('Could not load journal articles', result.status);
	} catch (error) {
		console.error('Could not load journal articles by article type', { error });

		return resultFail('Could not load journal articles');
	}
};

export const getJournalArticlesByAuthor = async (
	language: string,
	authorUuid: string,
): Promise<Result<ISbStoryData<JournalArticle>[]>> => {
	try {
		const result = await storyblokContent.getLatestArticlesByAuthor(authorUuid, language);

		return result.success ? result : resultFail('Could not load journal articles', result.status);
	} catch (error) {
		console.error('Could not load journal articles by author', { error });

		return resultFail('Could not load journal articles');
	}
};

const getDefaultLanguageCount = async (
	language: string,
	selectedLanguageCount: number,
	getDefaultLanguageResult: () => Promise<Result<number>>,
): Promise<number> => {
	if (language === defaultLanguage) {
		return selectedLanguageCount;
	}
	const result = await getDefaultLanguageResult();

	return result.success ? result.data : selectedLanguageCount;
};

const buildJournalOverviewPathname = (journalPath: string, filter: JournalOverviewRequest['filter']): string => {
	if (filter?.tagSlug) {
		return `${journalPath}?tag=${encodeURIComponent(filter.tagSlug)}`;
	}
	if (filter?.articleTypeSlug) {
		return `${journalPath}?type=${encodeURIComponent(filter.articleTypeSlug)}`;
	}

	return journalPath;
};

const buildHomeBreadcrumb = (homeLabel: string, lang: string, currency: WebsiteCurrency): JournalBreadcrumbLink => ({
	label: homeLabel,
	href: getWebsitePublicPath(lang, currency, ''),
});

const buildJournalOverviewBreadcrumbs = (
	labels: JournalOverviewRequest['labels'],
	journalPath: string,
	lang: string,
	currency: WebsiteCurrency,
	activeFilter?: JournalBreadcrumbLink,
): JournalBreadcrumbLink[] => {
	const breadcrumbs = [
		buildHomeBreadcrumb(labels.homeLabel, lang, currency),
		{ label: labels.journalLabel, href: journalPath },
	];

	return activeFilter ? [...breadcrumbs, activeFilter] : breadcrumbs;
};

const buildJournalArticleBreadcrumbs = (
	homeLabel: string,
	journalLabel: string,
	journalPath: string,
	articleTitle: string,
	articleHref: string,
	lang: string,
	currency: WebsiteCurrency,
): JournalBreadcrumbLink[] => [
	buildHomeBreadcrumb(homeLabel, lang, currency),
	{ label: journalLabel, href: journalPath },
	{ label: articleTitle, href: articleHref },
];
