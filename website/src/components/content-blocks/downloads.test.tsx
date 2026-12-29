import { FilterDropdown } from '@/components/filters/filter-dropdown';
import type { Document, Downloads } from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, resultOk } from '@/lib/result';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import { getDocumentCategoryLabelsAction, getDocumentsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { renderToStaticMarkup } from 'react-dom/server';
import { DownloadsBlock } from './downloads';
import { DownloadsList } from './downloads-list';

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getDocumentsAction: jest.fn(),
	getDocumentCategoryLabelsAction: jest.fn(),
	getPersonsByUuidsAction: jest.fn(),
}));
jest.mock('@/components/filters/filter-dropdown', () => ({ FilterDropdown: jest.fn(() => null) }));
jest.mock('@/components/filters/filter-search', () => ({ FilterSearch: () => null }));
jest.mock('./downloads-list', () => ({ DownloadsList: jest.fn(() => null) }));
jest.mock('next-intl/server', () => ({ getTranslations: () => Promise.resolve((key: string) => key) }));
jest.mock('@storyblok/react', () => ({ storyblokEditable: () => ({}) }));

const createDocument = (uuid: string, category: Document['category']) =>
	createStoryFixture<Document>({
		uuid,
		content: {
			category,
			year: '2024',
			files: [
				{
					component: 'documentFile',
					_uid: uuid,
					language: 'en',
					file: { ...assetFixture, filename: `https://example.org/${uuid}.pdf` },
				},
			],
			component: 'document',
			_uid: uuid,
		},
	});

const audit = createDocument('audit', 'audit-report');
const annual = createDocument('annual', 'annual-report');

const renderBlock = async (fields: Partial<Downloads>) => {
	const blok: Downloads = { component: 'downloads', _uid: 'downloads', ...fields };

	return renderToStaticMarkup(
		await DownloadsBlock({
			blok,
			lang: 'en',
			currency: 'USD',
			searchParams: Promise.resolve({ document: 'audit-report' }),
		}),
	);
};

beforeEach(() => jest.clearAllMocks());

test('says so when the documents of its categories could not be loaded', async () => {
	jest.mocked(getDocumentsAction).mockResolvedValue(resultFail('Could not fetch Storyblok stories'));

	expect(await renderBlock({ documents: [audit], categories: ['annual-report'] })).toContain('downloads.load-error');
	expect(DownloadsList).not.toHaveBeenCalled();
});

test('keeps filtering by category when the category labels could not be loaded', async () => {
	jest.mocked(getDocumentCategoryLabelsAction).mockResolvedValue(resultFail('Could not fetch the labels'));

	await renderBlock({ documents: [audit, annual] });

	const listProps = jest.mocked(DownloadsList).mock.calls[0]?.[0];
	expect(listProps?.documents.map(({ id }) => id)).toEqual(['audit']);
	expect(jest.mocked(FilterDropdown).mock.calls.at(-1)?.[0].selectedValue).toBe('audit-report');
});

test('shows the documents of its categories', async () => {
	jest.mocked(getDocumentsAction).mockResolvedValue(resultOk([audit, annual]));
	jest.mocked(getDocumentCategoryLabelsAction).mockResolvedValue(resultOk({ 'annual-report': 'Annual Report' }));

	await renderBlock({ categories: ['annual-report'] });

	expect(jest.mocked(DownloadsList).mock.calls[0]?.[0].documents.map(({ id }) => id)).toEqual(['annual']);
});
