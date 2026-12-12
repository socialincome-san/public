import type { LocalPartner, Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokMultilink } from '@/generated/storyblok/types/storyblok';
import type { WebsiteCurrency } from '@/lib/i18n/utils';
import { resultFail, resultOk, type Result } from '@/lib/result';
import { getWebsitePathTailFromStoryblokSlug, getWebsitePublicPath } from '@/lib/storyblok/storyblok-paths';
import {
	createWebsiteJournalArticleLink,
	createWebsitePersonLink,
	formatArticleAuthorNames,
	formatStoryblokUrl,
	getArticleAuthors,
	getArticleTitle,
	getDocumentAuthorUuids,
	getDocumentYear,
	getPersonAvatarSrc,
	getPersonDisplayName,
	getRoleLabel,
	resolveStoryblokLink,
} from '@/lib/storyblok/storyblok-utils';
import { toCountryCode } from '@/lib/types/country';
import {
	getAllPersons,
	getArticlesByUuids,
	getCommunityGlobals,
	getCommunityPages,
	getContributionAreaLabels,
	getDocuments,
	getLocalPartners,
	getPrimaryRoleLabels,
} from '@/modules/storyblok-content/storyblok-content.cache';
import type { ISbStoryData } from '@storyblok/js';
import { communityPageSchema, type CommunityPage, type StoryReference } from './community.schemas';
import type {
	CommunityPanelData,
	CommunityPerson,
	PersonAssessment,
	PersonAssessmentRole,
	PersonContribution,
	PersonDocument,
} from './community.types';

const ARTICLE_IMAGE_SIZE = 128;

const toUuid = (reference: StoryReference) => (typeof reference === 'string' ? reference : reference.uuid);

const toHref = (link: StoryblokMultilink | undefined, language: string, currency: WebsiteCurrency) => {
	const href = resolveStoryblokLink(link, language, currency);

	return href === '#' ? undefined : href;
};

const blankToUndefined = (value: string | undefined) => (value?.trim() ? value.trim() : undefined);

// Labels written before the field became a datasource dropdown are free text and shown as is
const toAreaLabel = (value: string | number, areaLabels: Record<string, string>) => {
	const code = String(value).trim();

	return areaLabels[code] ?? code;
};

export const getCommunityPanelData = async (
	page: CommunityPage,
	language: string,
	currency: WebsiteCurrency,
): Promise<Result<CommunityPanelData | null>> => {
	if (!page.communityEnabled) {
		return resultOk(null);
	}

	const pageArticles = (page.communityArticles ?? []).map(toUuid);
	const globalsPromise = getCommunityGlobals(language);
	const articlesPromise =
		pageArticles.length > 0
			? getArticlesByUuids(language, pageArticles)
			: globalsPromise.then((result) =>
					getArticlesByUuids(language, result.success ? (result.data.content.defaultArticles ?? []).map(toUuid) : []),
				);
	const [globalsResult, personsResult, roleLabelsResult, areaLabelsResult, articlesResult] = await Promise.all([
		globalsPromise,
		getAllPersons(language),
		getPrimaryRoleLabels(language),
		getContributionAreaLabels(language),
		articlesPromise,
	]);
	if (!globalsResult.success || !personsResult.success || !roleLabelsResult.success || !areaLabelsResult.success) {
		console.error('Could not load the community panel', {
			globals: globalsResult.success || globalsResult.error,
			persons: personsResult.success || personsResult.error,
			roleLabels: roleLabelsResult.success || roleLabelsResult.error,
			areaLabels: areaLabelsResult.success || areaLabelsResult.error,
		});

		return resultFail('Could not load the community panel.');
	}

	const globals = globalsResult.data.content;
	const persons = personsResult.data;
	const roleLabels = roleLabelsResult.data;
	const areaLabels = areaLabelsResult.data;
	const personsByUuid = new Map(persons.map((person) => [person.uuid, person]));

	const toPerson = (person: ISbStoryData<Person>): CommunityPerson => ({
		name: getPersonDisplayName(person),
		imageSrc: getPersonAvatarSrc(person) ?? undefined,
		href: createWebsitePersonLink(person.slug, language, currency),
	});
	const findPerson = (reference: StoryReference) => {
		const person = personsByUuid.get(toUuid(reference));

		return person ? toPerson(person) : undefined;
	};
	const findPeople = (references: StoryReference[] = []) =>
		references.map(findPerson).filter((person) => person !== undefined);

	const activeVolunteers = persons.filter((person) => person.content.volunteerStatus === 'active');
	const countries = new Set(activeVolunteers.map((person) => String(person.content.country ?? '')).filter(Boolean));
	const ctaLabel = blankToUndefined(globals.ctaLabel);
	const ctaHref = toHref(globals.ctaLink, language, currency);

	return resultOk({
		volunteerCount: activeVolunteers.length,
		countryCount: countries.size,
		roleCount: Object.keys(roleLabels).length,
		headline: globals.headline,
		headlineEmphasis: blankToUndefined(globals.headlineEmphasis),
		intro: blankToUndefined(globals.intro),
		volunteersHref: toHref(globals.volunteersLink, language, currency),
		tickerItems: (globals.tickerItems ?? '')
			.split('\n')
			.map((item) => item.trim())
			.filter(Boolean),
		mistakeText: blankToUndefined(globals.mistakeText),
		contactEmail: blankToUndefined(page.communityContactEmail),
		maintainers: (page.communityContributors ?? [])
			.map((group) => ({ label: toAreaLabel(group.label, areaLabels), people: findPeople(group.people) }))
			.filter((group) => group.people.length > 0),
		worldsTitle: blankToUndefined(globals.worldsTitle),
		worlds: (globals.worlds ?? []).map((world) => ({
			name: world.name,
			tag: blankToUndefined(world.tag),
			text: blankToUndefined(world.text),
			people: findPeople(world.people),
		})),
		rolesTitle: blankToUndefined(globals.rolesTitle),
		rolesText: blankToUndefined(globals.rolesText),
		roles: (globals.roles ?? []).flatMap((role) => {
			const person = findPerson(role.person);

			return person ? [{ role: getRoleLabel(role.role, roleLabels), person, email: role.email }] : [];
		}),
		waysInTitle: blankToUndefined(globals.waysInTitle),
		waysIn: (globals.waysIn ?? []).map((way) => ({
			name: way.name,
			effort: blankToUndefined(way.effort),
			href: toHref(way.link, language, currency),
		})),
		cta: ctaLabel && ctaHref ? { label: ctaLabel, href: ctaHref } : undefined,
		readingTitle: blankToUndefined(globals.readingTitle),
		articles: (articlesResult.success ? articlesResult.data : []).map((article) => ({
			title: getArticleTitle(article),
			author: formatArticleAuthorNames(getArticleAuthors(article.content), language),
			href: createWebsiteJournalArticleLink(article.slug, language, currency),
			imageSrc: article.content.image?.filename
				? formatStoryblokUrl(
						article.content.image.filename,
						ARTICLE_IMAGE_SIZE,
						ARTICLE_IMAGE_SIZE,
						article.content.image.focus,
					)
				: undefined,
		})),
	});
};

export const getPersonContributions = async (
	personUuid: string,
	language: string,
	currency: WebsiteCurrency,
): Promise<Result<PersonContribution[]>> => {
	const [pagesResult, areaLabelsResult] = await Promise.all([
		getCommunityPages(language),
		getContributionAreaLabels(language),
	]);
	if (!pagesResult.success || !areaLabelsResult.success) {
		return resultFail('Could not load the person contributions.');
	}

	return resultOk(
		pagesResult.data.flatMap((story) => {
			const page = communityPageSchema.safeParse(story.content);
			const roles = (page.success ? (page.data.communityContributors ?? []) : [])
				.filter((group) => group.people.some((reference) => toUuid(reference) === personUuid))
				.map((group) => toAreaLabel(group.label, areaLabelsResult.data))
				.filter(Boolean);
			if (roles.length === 0) {
				return [];
			}
			const { title } = story.content;

			return [
				{
					title: typeof title === 'string' && title.trim() ? title.trim() : story.name,
					href: getWebsitePublicPath(language, currency, getWebsitePathTailFromStoryblokSlug(story.full_slug)),
					roles: [...new Set(roles)],
				},
			];
		}),
	);
};

const ASSESSMENT_ROLE_FIELDS = [
	['lead', 'assessmentLead'],
	['reviewer', 'assessmentReviewer'],
] as const satisfies [PersonAssessmentRole, keyof LocalPartner][];

export const getPersonAssessments = async (
	personUuid: string,
	language: string,
	currency: WebsiteCurrency,
): Promise<Result<PersonAssessment[]>> => {
	const partnersResult = await getLocalPartners(language);
	if (!partnersResult.success) {
		return resultFail('Could not load the person assessments.');
	}

	return resultOk(
		partnersResult.data.flatMap((story) => {
			const roles = ASSESSMENT_ROLE_FIELDS.filter(([, field]) =>
				(story.content[field] ?? []).some((reference) => toUuid(reference) === personUuid),
			).map(([role]) => role);
			if (roles.length === 0) {
				return [];
			}

			return [
				{
					title:
						typeof story.content.title === 'string' && story.content.title.trim() ? story.content.title.trim() : story.name,
					href: getWebsitePublicPath(language, currency, getWebsitePathTailFromStoryblokSlug(story.full_slug)),
					countryCode: toCountryCode(story.content.countryIsoCode?.toString()) ?? undefined,
					roles,
				},
			];
		}),
	);
};

export const getPersonDocuments = async (personUuid: string, language: string): Promise<Result<PersonDocument[]>> => {
	const documentsResult = await getDocuments(language);
	if (!documentsResult.success) {
		return resultFail('Could not load the person documents.');
	}

	return resultOk(
		documentsResult.data
			.flatMap((story) => {
				// Like the downloads page, leave out documents without a file: there is nothing to link to
				const files = story.content.files?.filter(({ file }) => file.filename) ?? [];
				const file = files.find((documentFile) => documentFile.language.split('+').includes(language)) ?? files[0];
				if (!file?.file.filename || !getDocumentAuthorUuids(story).includes(personUuid)) {
					return [];
				}

				return [
					{
						id: story.uuid,
						title: story.content.title ?? story.name,
						href: file.file.filename,
						year: getDocumentYear(story),
					},
				];
			})
			.sort((a, b) => b.year - a.year || a.title.localeCompare(b.title))
			.map(({ id, title, href }) => ({ id, title, href })),
	);
};
