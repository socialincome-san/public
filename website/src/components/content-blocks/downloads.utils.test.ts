import type { Document } from '@/generated/storyblok/types/109655/storyblok-components';
import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import { getCategoryOptions, groupDocuments, selectDocuments } from './downloads.utils';

const createDocument = (uuid: string, category: Document['category']) =>
	createStoryFixture<Document>({ uuid, content: { category, component: 'document', _uid: uuid } });

const annual2021 = createDocument('annual-2021', 'annual-report');
const annual2022 = createDocument('annual-2022', 'annual-report');
const audit2021 = createDocument('audit-2021', 'audit-report');
const zewo = createDocument('zewo', 'certification');
const allDocuments = [annual2021, annual2022, audit2021, zewo];

const select = (selection: Partial<Parameters<typeof selectDocuments>[0]>) =>
	selectDocuments({ specificDocuments: [], allDocuments, ...selection }).map(({ uuid }) => uuid);

describe('selectDocuments', () => {
	it('shows only the specific documents without a category', () => {
		expect(select({ specificDocuments: [zewo, annual2021] })).toEqual(['zewo', 'annual-2021']);
	});

	it('shows every document of several categories', () => {
		expect(select({ categories: ['audit-report', 'annual-report'] })).toEqual(['audit-2021', 'annual-2021', 'annual-2022']);
	});

	it('adds categories to the specific documents without repeating a document', () => {
		expect(select({ specificDocuments: [zewo, annual2022], categories: ['annual-report'] })).toEqual([
			'zewo',
			'annual-2022',
			'annual-2021',
		]);
	});

	it('leaves out excluded documents, also when they are picked or resolved', () => {
		expect(
			select({
				specificDocuments: [zewo],
				categories: ['annual-report'],
				excludedDocuments: ['annual-2021', zewo],
			}),
		).toEqual(['annual-2022']);
	});
});

describe('getCategoryOptions', () => {
	const categories = ['audit-report', 'annual-report', 'audit-report', ''];

	it('offers the used categories in the order of the labels', () => {
		const labels = { 'annual-report': 'Jahresbericht', certification: 'Zertifizierung', 'audit-report': 'Revisionsbericht' };

		expect(getCategoryOptions(categories, labels)).toEqual([
			{ value: 'annual-report', label: 'Jahresbericht' },
			{ value: 'audit-report', label: 'Revisionsbericht' },
		]);
	});

	it('adds a used category that has no label', () => {
		expect(getCategoryOptions(categories, { 'annual-report': 'Jahresbericht' })).toEqual([
			{ value: 'annual-report', label: 'Jahresbericht' },
			{ value: 'audit-report', label: 'Audit Report' },
		]);
	});

	it('keeps the used categories when the labels could not be loaded', () => {
		expect(getCategoryOptions(categories)).toEqual([
			{ value: 'audit-report', label: 'Audit Report' },
			{ value: 'annual-report', label: 'Annual Report' },
		]);
	});
});

describe('groupDocuments', () => {
	const documents = [
		{ id: 'a', year: 2021 },
		{ id: 'b', year: 2023 },
		{ id: 'c', year: 2021 },
	];
	const summarize = (singleCard: boolean, items = documents) =>
		groupDocuments(items, singleCard).map((group) => [group.title, group.documents.map(({ id }) => id).join()]);

	it('makes one card per year, newest first', () => {
		expect(summarize(false)).toEqual([
			['2023', 'b'],
			['2021', 'a,c'],
		]);
	});

	it('puts all years in one card, titled with their range', () => {
		expect(summarize(true)).toEqual([['2021–2023', 'b,a,c']]);
	});

	it('titles a single card with its only year', () => {
		expect(summarize(true, [{ id: 'a', year: 2021 }])).toEqual([['2021', 'a']]);
	});
});
