import type { Document, Downloads } from '@/generated/storyblok/types/109655/storyblok-components';
import { resultFail, resultOk } from '@/lib/result';
import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import { getDocumentsByUuidsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { renderToStaticMarkup } from 'react-dom/server';
import { DownloadsBlock } from './downloads';
import { DownloadsInText } from './downloads-in-text';

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({ getDocumentsByUuidsAction: jest.fn() }));
jest.mock('./downloads', () => ({ DownloadsBlock: jest.fn(() => null) }));

const report = createStoryFixture<Document>({
	uuid: 'report',
	content: { category: 'annual-report', component: 'document', _uid: 'report' },
});
const fields = {
	component: 'downloads' as const,
	_uid: 'downloads',
	documents: ['report'],
	showFilters: true,
	tableHeaderLabelFilename: '',
	tableHeaderLabelInfo: '',
	tableHeaderLabelLink: '',
};
const blok: Downloads = fields;

const renderBlock = async (block = blok) =>
	renderToStaticMarkup(await DownloadsInText({ blok: block, lang: 'en', currency: 'CHF' }));

beforeEach(() => jest.clearAllMocks());

it('loads documents that arrive as uuids and leaves out the filter bar', async () => {
	jest.mocked(getDocumentsByUuidsAction).mockResolvedValue(resultOk([report]));

	await renderBlock();

	expect(getDocumentsByUuidsAction).toHaveBeenCalledWith({ language: 'en', values: ['report'] });
	expect(jest.mocked(DownloadsBlock).mock.calls[0]?.[0].blok).toMatchObject({ documents: [report], showFilters: false });
});

it('shows nothing when the documents could not be loaded', async () => {
	jest.mocked(getDocumentsByUuidsAction).mockResolvedValue(resultFail('Could not fetch Storyblok stories'));

	expect(await renderBlock()).toBe('');
});

it('shows nothing, not even its spacing, when there are no documents', async () => {
	jest.mocked(getDocumentsByUuidsAction).mockResolvedValue(resultOk([]));

	expect(await renderBlock()).toBe('');
	expect(await renderBlock({ ...blok, documents: [] })).toBe('');
});
