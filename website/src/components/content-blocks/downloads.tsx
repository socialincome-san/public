import type { AnySearchParams } from '@/app/page-props';
import { FilterDropdown } from '@/components/filters/filter-dropdown';
import { getQueryValue, getSearchQuery, SEARCH_QUERY_KEY } from '@/components/filters/filter-query';
import { FilterSearch } from '@/components/filters/filter-search';
import type { Document, Downloads, Person } from '@/generated/storyblok/types/109655/storyblok-components';
import { type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsitePeoplePath,
	createWebsitePersonLink,
	getDocumentAuthorUuids,
	getDocumentYear,
	getOptionCode,
	getPersonAvatarSrc,
	getPersonDisplayName,
	resolveStoryblokLink,
} from '@/lib/storyblok/storyblok-utils';
import {
	getDocumentCategoryLabelsAction,
	getDocumentsAction,
	getPersonsByUuidsAction,
} from '@/modules/storyblok-content/storyblok-content.actions';
import { Alert, AlertDescription } from '@socialincome/design-system/feedback/alert/alert';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { FilterBar } from '@socialincome/design-system/layout/filter-bar/filter-bar';
import type { ISbStoryData } from '@storyblok/js';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';
import { type DownloadDocument, DownloadsList } from './downloads-list';
import { getCategoryOptions, selectDocuments } from './downloads.utils';

type Props = {
	blok: Downloads;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	searchParams?: Promise<AnySearchParams>;
};

const YEAR_QUERY_KEY = 'year';
const DOCUMENT_QUERY_KEY = 'document';

type DocumentAuthor = DownloadDocument['authors'][number];

const toAuthor = (person: ISbStoryData<Person>, lang: WebsiteLanguage, currency: WebsiteCurrency): DocumentAuthor => {
	const name = getPersonDisplayName(person);

	return {
		name,
		firstName: person.content.firstName || name.split(' ')[0],
		avatarUrl: getPersonAvatarSrc(person) ?? undefined,
		href: createWebsitePersonLink(person.slug, lang, currency),
	};
};

// Storyblok sends an empty field as ""
const nonEmpty = (value?: string) => (value?.length ? value : undefined);

const toDownloadDocument = (document: ISbStoryData<Document>, authors: DocumentAuthor[]): DownloadDocument => ({
	id: document.uuid,
	title: document.content.title ?? document.name,
	note: nonEmpty(document.content.note),
	category: getOptionCode(document.content.category),
	year: getDocumentYear(document),
	thumbnailUrl: document.content.thumbnail?.filename ?? undefined,
	authors,
	boardApproved: document.content.boardApproved === true,
	files: (document.content.files ?? []).flatMap(({ file, language }) =>
		file.filename ? [{ language, url: file.filename }] : [],
	),
});

export const DownloadsBlock = async ({ blok, lang, currency, searchParams }: Props) => {
	const allDocumentsResult = blok.categories?.length ? await getDocumentsAction(lang) : undefined;
	// The specific documents alone would look like the complete list
	if (allDocumentsResult && !allDocumentsResult.success) {
		const t = await getTranslations('website-common');

		return (
			<BlockWrapper {...storyblokEditable(blok)}>
				<div className="mx-auto max-w-220">
					<Alert variant="destructive">
						<AlertDescription>{t('downloads.load-error')}</AlertDescription>
					</Alert>
				</div>
			</BlockWrapper>
		);
	}

	const storyDocuments = selectDocuments({
		specificDocuments: (blok.documents ?? []).filter((document) => typeof document !== 'string'),
		allDocuments: allDocumentsResult?.data ?? [],
		categories: blok.categories,
		excludedDocuments: blok.excludedDocuments,
	});

	if (!storyDocuments.length) {
		return null;
	}

	const fixedYear = nonEmpty(blok.year?.trim());
	const authorUuids = [...new Set(storyDocuments.flatMap(getDocumentAuthorUuids))];
	const [t, resolvedSearchParams, personsResult, categoryLabelsResult] = await Promise.all([
		getTranslations('website-common'),
		searchParams,
		authorUuids.length ? getPersonsByUuidsAction({ language: lang, values: authorUuids }) : undefined,
		getDocumentCategoryLabelsAction(lang),
	]);
	const authorsByUuid = new Map(
		(personsResult?.success ? personsResult.data : []).map((person) => [person.uuid, toAuthor(person, lang, currency)]),
	);
	const documents = storyDocuments
		.map((document) =>
			toDownloadDocument(
				document,
				getDocumentAuthorUuids(document)
					.map((uuid) => authorsByUuid.get(uuid))
					.filter((author) => author !== undefined),
			),
		)
		// A document without files has nothing to download, e.g. a language version that was merged into another document
		.filter((document) => document.files.length > 0)
		.filter((document) => !fixedYear || String(document.year) === fixedYear);
	const showFilters = blok.showFilters !== false;
	// Without a filter bar the URL can't be changed back, so it mustn't narrow the list either
	const query = showFilters ? (resolvedSearchParams ?? {}) : {};
	const yearOptions = [...new Set(documents.map((document) => String(document.year)))]
		.sort((a, b) => b.localeCompare(a))
		.map((year) => ({ value: year, label: year }));
	const categoryOptions = getCategoryOptions(
		documents.map((document) => document.category),
		categoryLabelsResult.success ? categoryLabelsResult.data : undefined,
	);
	const yearQuery = getQueryValue(query, YEAR_QUERY_KEY);
	const categoryQuery = getQueryValue(query, DOCUMENT_QUERY_KEY);
	const searchQuery = getSearchQuery(query).toLowerCase();
	const selectedYear = yearOptions.some((option) => option.value === yearQuery) ? yearQuery : undefined;
	const selectedCategory = categoryOptions.some((option) => option.value === categoryQuery) ? categoryQuery : undefined;
	const boardHref = resolveStoryblokLink(blok.boardLink, lang, currency);
	const visibleDocuments = documents.filter(
		(document) =>
			(!selectedYear || String(document.year) === selectedYear) &&
			(!selectedCategory || document.category === selectedCategory) &&
			(!searchQuery || document.title.toLowerCase().includes(searchQuery)),
	);

	return (
		<BlockWrapper {...storyblokEditable(blok)}>
			<div className="mx-auto max-w-220 space-y-8">
				{showFilters ? (
					<FilterBar
						filters={
							<>
								{fixedYear ? null : (
									<FilterDropdown
										allLabel={t('downloads.all-years', { count: yearOptions.length })}
										options={yearOptions}
										queryKey={YEAR_QUERY_KEY}
										selectedValue={selectedYear}
									/>
								)}
								<FilterDropdown
									allLabel={t('downloads.all-documents', { count: categoryOptions.length })}
									options={categoryOptions}
									queryKey={DOCUMENT_QUERY_KEY}
									selectedValue={selectedCategory}
								/>
							</>
						}
						summary={t('downloads.document-count', { count: visibleDocuments.length })}
						search={
							<FilterSearch
								queryKey={SEARCH_QUERY_KEY}
								label={t('downloads.search-label')}
								placeholder={t('downloads.search-placeholder')}
								compactPlaceholder={t('downloads.search-placeholder-count', { count: visibleDocuments.length })}
							/>
						}
					/>
				) : null}
				<DownloadsList
					documents={visibleDocuments}
					singleCard={blok.singleCard === true}
					cardHeader={blok.cardHeader ?? 'year'}
					hideFooter={blok.hideFooter === true}
					// There is no board page yet; the people page introduces the board
					boardHref={boardHref === '#' ? createWebsitePeoplePath(lang, currency) : boardHref}
				/>
			</div>
		</BlockWrapper>
	);
};
