import type { Document, Downloads } from '@/generated/storyblok/types/109655/storyblok-components';
import { getOptionCode } from '@/lib/storyblok/storyblok-utils';
import { humanizeIdentifier } from '@/lib/utils/string-utils';
import type { ISbStoryData } from '@storyblok/js';

type DocumentStory = ISbStoryData<Document>;

type DocumentSelection = Pick<Downloads, 'categories' | 'excludedDocuments'> & {
	specificDocuments: DocumentStory[];
	allDocuments: DocumentStory[];
};

// The specific documents keep the order the editor gave them, the rest of the categories follows
export const selectDocuments = ({
	specificDocuments,
	allDocuments,
	categories = [],
	excludedDocuments = [],
}: DocumentSelection): DocumentStory[] => {
	const excludedUuids = new Set(
		excludedDocuments.map((document) => (typeof document === 'string' ? document : document.uuid)),
	);
	const categoryDocuments = categories.flatMap((category) =>
		allDocuments.filter((document) => getOptionCode(document.content.category) === getOptionCode(category)),
	);
	const documents = new Map([...specificDocuments, ...categoryDocuments].map((document) => [document.uuid, document]));

	return [...documents.values()].filter((document) => !excludedUuids.has(document.uuid));
};

// In the order of the labels. A category without a label, e.g. because the labels could not be loaded, follows with its
// code as the name, so that the filter and links to it keep working
export const getCategoryOptions = (categories: string[], labels: Partial<Record<string, string>> = {}) => {
	const used = new Set(categories.filter(Boolean));
	const labelled = Object.keys(labels).filter((category) => used.has(category));

	return [...new Set([...labelled, ...used])].map((value) => ({
		value,
		label: labels[value] ?? humanizeIdentifier(value),
	}));
};

type DocumentGroup<T> = { title: string; documents: T[] };

export const groupDocuments = <T extends { year: number }>(documents: T[], singleCard: boolean): DocumentGroup<T>[] => {
	const sorted = documents.toSorted((a, b) => b.year - a.year);
	const years = [...new Set(sorted.map((document) => document.year))];

	if (singleCard && years.length > 1) {
		return [{ title: `${years[years.length - 1]}–${years[0]}`, documents: sorted }];
	}

	return years.map((year) => ({
		title: String(year),
		documents: sorted.filter((document) => document.year === year),
	}));
};
