import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { WORLD_MAP_AFRICA } from './geometry/africa';
import { WORLD_MAP_EUROPE } from './geometry/europe';
import { WORLD_MAP_WORLD } from './geometry/world';
import { WorldMap, type WorldMapEntry } from './world-map';

const texts = {
	zoomIn: 'Zoom in',
	zoomOut: 'Zoom out',
	zoomReset: 'Reset the view',
};

const countryNames: Record<string, string> = {
	ch: 'Switzerland',
	gb: 'United Kingdom',
	us: 'United States',
	sl: 'Sierra Leone',
	za: 'South Africa',
	sg: 'Singapore',
	it: 'Italy',
	br: 'Brazil',
	in: 'India',
	ke: 'Kenya',
};

const portrait = { src: '/assets/storybook/gallery-portrait.jpg' };
const logo = { src: '/assets/storybook/sdg/sdg-03.webp' };

const universities: WorldMapEntry[] = [
	{
		id: 'eth',
		name: 'ETH Zurich',
		shortName: 'ETH',
		detail: 'Zurich, Switzerland',
		image: logo,
		imageShape: 'logo',
		kind: 'university',
		href: 'https://ethz.ch',
		coordinates: { longitude: 8.5476, latitude: 47.3764 },
		countryCode: 'ch',
	},
	{
		id: 'oxford',
		name: 'University of Oxford',
		shortName: 'Oxford',
		detail: 'Oxford, United Kingdom',
		imageShape: 'logo',
		kind: 'university',
		coordinates: { longitude: -1.2544, latitude: 51.7548 },
		countryCode: 'gb',
	},
	{
		id: 'harvard',
		name: 'Harvard University',
		shortName: 'Harvard',
		detail: 'Cambridge, United States',
		imageShape: 'logo',
		kind: 'university',
		href: 'https://harvard.edu',
		coordinates: { longitude: -71.1167, latitude: 42.377 },
		countryCode: 'us',
	},
	{
		id: 'njala',
		name: 'Njala University',
		shortName: 'Njala',
		detail: 'Njala, Sierra Leone',
		imageShape: 'logo',
		kind: 'university',
		coordinates: { longitude: -12.075, latitude: 8.1103 },
		countryCode: 'sl',
	},
	{
		id: 'uct',
		name: 'University of Cape Town',
		shortName: 'UCT',
		detail: 'Cape Town, South Africa',
		imageShape: 'logo',
		kind: 'university',
		coordinates: { longitude: 18.4605, latitude: -33.9577 },
		countryCode: 'za',
	},
	{
		id: 'nus',
		name: 'National University of Singapore',
		shortName: 'NUS',
		detail: 'Singapore',
		imageShape: 'logo',
		kind: 'university',
		coordinates: { longitude: 103.7764, latitude: 1.2966 },
		countryCode: 'sg',
	},
];

const volunteers: WorldMapEntry[] = [
	{
		id: 'amara',
		name: 'Amara',
		detail: 'Sierra Leone',
		image: portrait,
		href: '/person/amara',
		kind: 'volunteer',
		countryCode: 'sl',
	},
	{
		id: 'lena',
		name: 'Lena',
		detail: 'Switzerland',
		image: portrait,
		href: '/person/lena',
		kind: 'volunteer',
		countryCode: 'ch',
	},
	{ id: 'noah', name: 'Noah', detail: 'Switzerland', href: '/person/noah', kind: 'volunteer', countryCode: 'ch' },
	{ id: 'elena', name: 'Elena', detail: 'Italy', href: '/person/elena', kind: 'volunteer', countryCode: 'it' },
	{
		id: 'joao',
		name: 'João',
		detail: 'Brazil',
		image: portrait,
		href: '/person/joao',
		kind: 'volunteer',
		countryCode: 'br',
	},
	{ id: 'priya', name: 'Priya', detail: 'India', href: '/person/priya', kind: 'volunteer', countryCode: 'in' },
	{ id: 'wanjiku', name: 'Wanjiku', detail: 'Kenya', href: '/person/wanjiku', kind: 'volunteer', countryCode: 'ke' },
	{
		id: 'emma',
		name: 'Emma',
		detail: 'United States',
		image: portrait,
		href: '/person/emma',
		kind: 'volunteer',
		countryCode: 'us',
	},
];

// Enough people to force clusters and the marker display
const crowd: WorldMapEntry[] = ['ch', 'de', 'fr', 'it', 'gb', 'us', 'sl', 'ke', 'in', 'br', 'au', 'jp', 'ng', 'es'].flatMap(
	(code, countryIndex) =>
		Array.from({ length: (countryIndex % 5) + 2 }, (_, index) => ({
			id: `${code}-${index}`,
			name: `Person ${countryIndex * 10 + index}`,
			detail: code.toUpperCase(),
			href: `/person/${code}-${index}`,
			countryCode: code,
		})),
);

const meta = {
	title: 'Data Display/WorldMap',
	component: WorldMap,
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'Interactive world map that shows people and organisations where they are: the sibling of `AfricaMap` for the whole world. Entries sit on the map as pills with a portrait or logo and a name; entries in the same spot gather into clusters that open a small list. Hovering, focusing or tapping shows a card with the full name, a detail line and a link where there is one, and lights up the country the entry belongs to. The geometry comes pre-projected from `./geometry`: the world in the Mercator projection, each region (africa, europe, northAmerica, southAmerica, asia, oceania) in a Lambert azimuthal equal-area projection of its own. `display` switches between pills and plain markers, and `auto` falls back to markers once the map gets crowded. With `fit="entries"` the map crops to where the entries are. `countryPopups` adds one card per country that opens from anywhere on its land, `filters` lets visitors narrow the map to one kind of entry with buttons below it, `navigation` adds zoom buttons and double-click zoom, and `stats` animated counters below the map.',
			},
		},
	},
	decorators: [
		(Story) => (
			<div className="bg-website-gradient px-4 py-24">
				<div className="mx-auto max-w-3xl">
					<Story />
				</div>
			</div>
		),
	],
	argTypes: {
		appearance: { control: 'select', options: ['light', 'satellite'] },
		display: { control: 'select', options: ['auto', 'pills', 'markers'] },
		pillContent: { control: 'select', options: ['imageName', 'image', 'name'] },
		fit: { control: 'select', options: ['frame', 'entries'] },
	},
	args: {
		label: 'World map of universities and volunteers',
		geometry: WORLD_MAP_WORLD,
		entries: [...universities, ...volunteers],
		highlightedCountries: ['ch', 'gb', 'us', 'sl', 'za', 'sg', 'it', 'br', 'in', 'ke'],
		formatGroupLabel: (count: number) => `${count} people`,
		locale: 'en',
		texts,
	},
} satisfies Meta<typeof WorldMap>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Universities: Story = {
	args: {
		entries: universities,
		highlightedCountries: universities.flatMap(({ countryCode }) => countryCode ?? []),
	},
};

export const VolunteersByCountry: Story = {
	args: {
		entries: volunteers,
		highlightedCountries: volunteers.flatMap(({ countryCode }) => countryCode ?? []),
	},
};

export const EuropeFocus: Story = {
	args: {
		geometry: WORLD_MAP_EUROPE,
		entries: [...universities, ...volunteers],
		highlightedCountries: ['ch', 'gb', 'it'],
	},
};

export const AfricaFocus: Story = {
	args: {
		geometry: WORLD_MAP_AFRICA,
		entries: [...universities, ...volunteers],
		highlightedCountries: ['sl', 'za', 'ke'],
	},
};

export const Satellite: Story = {
	args: { appearance: 'satellite', clouds: true },
};

export const SatelliteAfrica: Story = {
	args: {
		appearance: 'satellite',
		clouds: true,
		geometry: WORLD_MAP_AFRICA,
		entries: [...universities, ...volunteers].filter(({ countryCode }) =>
			['sl', 'ke', 'za', 'ng'].includes(countryCode ?? ''),
		),
		highlightedCountries: ['sl', 'ke', 'za'],
	},
};

// Mauritius lies just off the Africa frame and past the edge of the satellite image
export const SatelliteBeyondImage: Story = {
	args: {
		appearance: 'satellite',
		geometry: WORLD_MAP_AFRICA,
		entries: [
			...volunteers.filter(({ countryCode }) => ['sl', 'ke'].includes(countryCode ?? '')),
			{ id: 'maya', name: 'Maya', detail: 'Mauritius', countryCode: 'mu' },
		],
		highlightedCountries: [],
	},
};

export const Crowded: Story = {
	args: {
		entries: crowd,
		highlightedCountries: [...new Set(crowd.flatMap(({ countryCode }) => countryCode ?? []))],
	},
};

export const WithoutLinks: Story = {
	args: {
		entries: Array.from({ length: 12 }, (_, index) => ({
			id: `person-${index}`,
			name: `Person ${index + 1}`,
			detail: 'Switzerland',
			countryCode: 'ch',
		})),
		highlightedCountries: ['ch'],
	},
};

// One entry at each end of the map
export const Edges: Story = {
	args: {
		display: 'markers',
		entries: [
			{ id: 'sela', name: 'Sela Tupou-Vaipulu', detail: 'Wallis and Futuna', countryCode: 'wf' },
			{ id: 'losa', name: 'Losa Tupou-Vaipulu', detail: 'Tuvalu', countryCode: 'tv' },
		],
		highlightedCountries: [],
	},
};

export const Markers: Story = {
	args: { display: 'markers' },
};

export const ImagePills: Story = {
	args: { pillContent: 'image', entries: universities },
};

export const NamePills: Story = {
	args: { pillContent: 'name', entries: universities },
};

export const FitContent: Story = {
	args: {
		fit: 'entries',
		entries: [...universities.filter(({ countryCode }) => countryCode === 'ch'), ...volunteers.slice(1, 4)],
		highlightedCountries: ['ch', 'it'],
	},
};

export const WithNavigation: Story = {
	args: { navigation: true },
};

export const CountryCards: Story = {
	args: {
		countryPopups: true,
		formatCountryName: (code: string) => countryNames[code],
	},
};

export const VisitorFilter: Story = {
	args: {
		countryPopups: true,
		formatCountryName: (code: string) => countryNames[code],
		filters: [
			{ label: 'All' },
			{
				kind: 'university',
				label: 'Universities',
				highlightedCountries: [...new Set(universities.flatMap(({ countryCode }) => countryCode ?? []))],
			},
			{
				kind: 'volunteer',
				label: 'Volunteers',
				highlightedCountries: [...new Set(volunteers.flatMap(({ countryCode }) => countryCode ?? []))],
			},
		],
	},
};

export const WithStats: Story = {
	args: {
		stats: () => [
			{ value: 48, label: 'Universities' },
			{ value: 125, label: 'Volunteers' },
			{ value: 32, label: 'Countries' },
		],
	},
};

export const Still: Story = {
	args: { interactive: false, animated: false },
};

export const NoEntries: Story = {
	args: { entries: [], highlightedCountries: [] },
};
