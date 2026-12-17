import type { DefaultPageProps } from '@/app/[lang]/[currency]';
import { WorldMapBlock } from '@/components/content-blocks/world-map';
import type { WorldMap } from '@/generated/storyblok/types/109655/storyblok-components';
import { toWebsiteCurrency, toWebsiteLanguage } from '@/lib/i18n/utils';

// Temporary preview of every WorldMap variation with real Storyblok content; delete before merging.
// The generated type has a string index signature, which would make Omit drop every known key
type WorldMapVariation = Omit<
	{ [K in keyof WorldMap as string extends K ? never : number extends K ? never : K]: WorldMap[K] },
	'_uid' | 'component'
>;

const VARIATIONS: WorldMapVariation[] = [
	{
		heading: '1 · Defaults',
		description: 'World, universities and volunteers, automatic display, statistics.',
		showStats: true,
	},
	{ heading: '2 · Universities only', dataset: 'universities' },
	{ heading: '3 · Volunteers only', dataset: 'volunteers' },
	{ heading: '4 · Europe focus', focus: 'europe' },
	{ heading: '5 · Africa focus', focus: 'africa' },
	{
		heading: '6 · Zoom allowed: buttons and double-click',
		description: 'Double-click anywhere on the map to zoom in on that spot.',
		navigation: true,
	},
	{ heading: '7 · Image-only pills', pillContent: 'image' },
	{ heading: '8 · Markers display mode', display: 'markers' },
	{
		heading: '9 · Fit to content, filtered to Switzerland and Sierra Leone',
		initialView: 'content',
		filterCountries: ['CH', 'SL'],
	},
	{
		heading: '10 · Compact, static, no animation, no highlighting',
		size: 'compact',
		static: true,
		noAnimation: true,
		countryHighlighting: 'none',
	},
	{
		heading: '11 · XL, everything on',
		size: 'xl',
		navigation: true,
		countryPopups: true,
		visitorFilter: true,
		showStats: true,
	},
	{
		heading: '12 · Satellite with clouds',
		mapColor: 'satellite',
		clouds: true,
		navigation: true,
	},
	{
		heading: '13 · Satellite, Africa focus',
		mapColor: 'satellite',
		clouds: true,
		focus: 'africa',
	},
	{
		heading: '14 · Country cards: hover a country for everyone in it',
		countryPopups: true,
	},
	{
		heading: '15 · Visitor filter: universities, volunteers or both',
		visitorFilter: true,
		countryPopups: true,
	},
];

export default async function WorldMapTestRoute({ params }: DefaultPageProps) {
	const resolved = await params;
	const lang = toWebsiteLanguage(resolved.lang);
	const currency = toWebsiteCurrency(resolved.currency);

	return (
		<>
			{VARIATIONS.map((variation, index) => (
				<WorldMapBlock
					key={variation.heading}
					blok={{ _uid: `world-map-test-${index}`, component: 'worldMap', marginBottom: 'lg', ...variation }}
					lang={lang}
					currency={currency}
				/>
			))}
		</>
	);
}
