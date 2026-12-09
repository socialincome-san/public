import type { Gallery, GalleryBlock as GalleryBlok } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokAsset } from '@/generated/storyblok/types/storyblok';
import { resultFail, resultOk } from '@/lib/result';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import { getGalleriesByUuidsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { PhotoGallery } from '@socialincome/design-system/data-display/photo-gallery/photo-gallery';
import { renderToStaticMarkup } from 'react-dom/server';
import { GalleryBlock } from './gallery';

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({
	getGalleriesByUuidsAction: jest.fn(),
}));

jest.mock('@socialincome/design-system/data-display/photo-gallery/photo-gallery', () => ({
	PhotoGallery: jest.fn(() => null),
}));

jest.mock('@storyblok/react', () => ({
	storyblokEditable: jest.fn(() => ({})),
}));

jest.mock('next-intl/server', () => ({
	getTranslations: jest.fn(() =>
		Promise.resolve((key: string, values?: Record<string, string | number>) =>
			[key, ...Object.values(values ?? {})].join(' '),
		),
	),
}));

const photo = (id: number, filename: string | null, fields: Partial<StoryblokAsset> = {}): StoryblokAsset => ({
	...assetFixture,
	id,
	filename,
	...fields,
});

const galleryStory = (photos: StoryblokAsset[], title = 'Field visit') =>
	createStoryFixture<Gallery>({
		id: 4711,
		uuid: 'gallery-uuid',
		name: 'field-visit',
		content: { title, photos, component: 'gallery', _uid: 'gallery' },
	});

const renderBlock = async (gallery: GalleryBlok['gallery'], placement?: 'page' | 'article', pile?: GalleryBlok['pile']) => {
	const blok: GalleryBlok = { gallery, pile, component: 'galleryBlock', _uid: 'block' };
	const markup = renderToStaticMarkup(await GalleryBlock({ blok, lang: 'de', placement }));

	return { markup, props: jest.mocked(PhotoGallery).mock.calls[0]?.[0] };
};

const WIDE = 'https://a.storyblok.com/f/109655/3000x2000/abc/market.jpg';
const TALL = 'https://a.storyblok.com/f/109655/1200x1600/def/portrait.jpg';

beforeEach(() => {
	jest.clearAllMocks();
});

describe('GalleryBlock', () => {
	test('maps the photos of a resolved gallery', async () => {
		const { props } = await renderBlock(galleryStory([photo(1, WIDE, { alt: 'Market in Kenema' }), photo(2, TALL)]));

		expect(getGalleriesByUuidsAction).not.toHaveBeenCalled();
		expect(props?.seed).toBe('4711');
		expect(props?.title).toBe('Field visit');
		expect(props?.labels).toEqual({
			close: 'photo-gallery.close',
			previous: 'photo-gallery.previous',
			next: 'photo-gallery.next',
		});
		expect(props?.photos).toEqual([
			{
				id: '1-0',
				src: `${WIDE}?_crop=smart&_ratio=0.6867`,
				detailSrc: WIDE,
				alt: 'Market in Kenema',
				openLabel: 'photo-gallery.open 1 2 Market in Kenema',
				aspectRatio: 1.5,
			},
			{
				id: '2-1',
				src: `${TALL}?_crop=smart&_ratio=0.6867`,
				detailSrc: TALL,
				alt: 'photo-gallery.photo 2 2',
				openLabel: 'photo-gallery.open-without-alt 2 2',
				aspectRatio: 0.75,
			},
		]);
	});

	test('loads the gallery of a block inside rich text by its uuid', async () => {
		jest.mocked(getGalleriesByUuidsAction).mockResolvedValue(resultOk([galleryStory([photo(1, WIDE)])]));

		const { props } = await renderBlock('gallery-uuid', 'article');

		expect(getGalleriesByUuidsAction).toHaveBeenCalledWith({ language: 'de', values: ['gallery-uuid'] });
		expect(props?.photos).toHaveLength(1);
	});

	test.each([
		[undefined, 'spread'],
		['', 'spread'],
		['spread', 'spread'],
		['stacked', 'stacked'],
	] as const)('lays the pile out as chosen: %s', async (pile, expected) => {
		const { props } = await renderBlock(galleryStory([photo(1, WIDE)]), 'page', pile);

		expect(props?.pile).toBe(expected);
	});

	test('hides the name of the gallery when the block says so', async () => {
		const blok: GalleryBlok = {
			gallery: galleryStory([photo(1, WIDE)]),
			hideTitle: true,
			component: 'galleryBlock',
			_uid: 'block',
		};
		renderToStaticMarkup(await GalleryBlock({ blok, lang: 'de' }));

		expect(jest.mocked(PhotoGallery).mock.calls[0]?.[0]).toMatchObject({ title: 'Field visit', hideTitle: true });
	});

	test('falls back to the name of the story without a title', async () => {
		const { props } = await renderBlock(galleryStory([photo(1, WIDE)], ''));

		expect(props?.title).toBe('field-visit');
	});

	test('passes on at most 18 photos and counts only those', async () => {
		const { props } = await renderBlock(galleryStory(Array.from({ length: 22 }, (_, index) => photo(index + 1, WIDE))));

		expect(props?.photos).toHaveLength(18);
		expect(props?.photos.at(-1)?.openLabel).toBe('photo-gallery.open-without-alt 18 18');
	});

	test('skips photos without a file', async () => {
		const { props } = await renderBlock(galleryStory([photo(1, null), photo(2, WIDE)]));

		expect(props?.photos.map(({ id }) => id)).toEqual(['2-0']);
	});

	test.each([
		['a gallery without photos', () => galleryStory([])],
		['no gallery', () => ''],
	])('renders nothing for %s', async (_, gallery) => {
		jest.mocked(getGalleriesByUuidsAction).mockResolvedValue(resultOk([]));

		const { markup } = await renderBlock(gallery());

		expect(markup).toBe('');
		expect(PhotoGallery).not.toHaveBeenCalled();
	});

	test('renders nothing when the gallery cannot be loaded', async () => {
		jest.mocked(getGalleriesByUuidsAction).mockResolvedValue(resultFail('Could not fetch Storyblok stories'));

		const { markup } = await renderBlock('gallery-uuid');

		expect(markup).toBe('');
	});
});
