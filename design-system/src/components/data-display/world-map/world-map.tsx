import NextImage from 'next/image';
import { useId } from 'react';
import { projectWorldMapPoint, type WorldMapGeometry } from './world-map-geometry';
import {
	fitWorldMapFrame,
	groupWorldMapAnchors,
	isInWorldMapFrame,
	widenWorldMapFrame,
	type WorldMapAnchor,
} from './world-map-layout';
import {
	type WorldMapAppearance,
	type WorldMapDisplay,
	type WorldMapPillContent,
	WorldMapStage,
	type WorldMapStageEntry,
	type WorldMapStageFilter,
	type WorldMapStageGroup,
	type WorldMapTexts,
} from './world-map-stage';

export type WorldMapEntry = {
	id: string;
	name: string;
	// Compact label on the pill; the popup shows the full name
	shortName?: string;
	// Second line in the popup, already formatted, such as a city or country name
	detail?: string;
	image?: { src: string };
	// Portraits are round; logos sit on a small white tile
	imageShape?: 'portrait' | 'logo';
	// Page the entry links to
	href?: string;
	// Exact position; entries without coordinates sit at the visual centre of their country
	coordinates?: { longitude: number; latitude: number };
	// ISO 3166-1 alpha-2 code: the fallback position, and the country the entry lights up
	countryCode?: string;
	// What kind of entry this is, such as `university`: what the visitor filter narrows by
	kind?: string;
};

type WorldMapProps = {
	// Accessible name of the map
	label: string;
	// Pre-projected shapes from ./geometry; pick the module of the geographic focus
	geometry: WorldMapGeometry;
	entries: WorldMapEntry[];
	// `entries` crops the map to where the entries are instead of showing the whole region
	fit?: 'frame' | 'entries';
	// Colour of the land. `satellite` shows a satellite image instead, on which a border only appears while its
	// country is hovered.
	appearance?: WorldMapAppearance;
	// Clouds drifting over the satellite image
	clouds?: boolean;
	// Countries drawn in the highlight colour, as ISO 3166-1 alpha-2 codes
	highlightedCountries?: string[];
	// `pills` shows every entry on the map, `markers` only dots with a card on hover. `auto` picks by density.
	display?: WorldMapDisplay;
	// What a pill shows
	pillContent?: WorldMapPillContent;
	// `false` renders a still map without popups or controls
	interactive?: boolean;
	// Entrance animation and idle motion
	animated?: boolean;
	// Zoom and pan controls
	navigation?: boolean;
	// One card per country: pointing anywhere at a country lists everyone in it under the country's name. A marker
	// under the pointer still shows its own card.
	countryPopups?: boolean;
	// Localised name of an ISO 3166-1 alpha-2 country code, for the title of a country card
	formatCountryName?: (countryCode: string) => string | undefined;
	// Buttons on the map that narrow it to one kind of entry; one without `kind` shows everything. They appear while at
	// least two of the kinds have entries.
	filters?: { kind?: string; label: string; highlightedCountries?: string[] }[];
	// Animated counters below the map, such as the number of universities and countries; gets the entries the map shows,
	// so that a region counts only its own
	stats?: (shownEntries: WorldMapEntry[]) => { value: number; label: string }[];
	// BCP 47 locale the stats numbers are formatted in
	locale?: string;
	// Accessible name for a cluster of several entries, such as `5 people`; the entries tell what kind they are
	formatGroupLabel: (count: number, entries: WorldMapEntry[]) => string;
	// Translated strings for the map's controls
	texts: WorldMapTexts;
};

// Entries this close together gather into one cluster, as a share of the frame width
const CLUSTER_RADIUS_SHARE = 0.032;
// `auto` keeps pills while the map stays this calm
const AUTO_PILL_GROUPS = 26;
const AUTO_PILL_ENTRIES = 60;

// NASA Blue Marble (public domain), reprojected per geometry and graded with the brand colours, like the africa map's
const satelliteSrcOf = (frameName: string) =>
	`/assets/world-map/satellite-${frameName.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}.webp`;
// The africa map's cloud tile: NASA Blue Marble cloud cover, repeating seamlessly sideways
const CLOUDS_SRC = '/assets/world-map/clouds.webp';
const CLOUDS_SIZE = { width: 1600, height: 640 };
// As on the africa map: the trade winds carry the clouds west across the tropics and the westerlies carry them east in
// the far north and south. Where the bands overlap, clouds seem to dissolve and form.
const CLOUD_BANDS = [
	{
		mask: 'mask-[linear-gradient(transparent_14%,#000_30%_70%,transparent_86%)]',
		motion: 'animate-[marquee-left_528s_linear_infinite,sway-y_110s_ease-in-out_infinite_alternate]',
	},
	{
		mask: 'mask-[linear-gradient(#000_14%,transparent_30%_70%,#000_86%)]',
		motion: 'animate-[marquee-right_792s_linear_infinite,sway-y_140s_ease-in-out_infinite_alternate-reverse]',
	},
];

export const WorldMap = ({
	label,
	geometry,
	entries,
	fit = 'frame',
	appearance = 'light',
	clouds = false,
	highlightedCountries = [],
	display = 'auto',
	pillContent = 'imageName',
	interactive = true,
	animated = true,
	navigation = false,
	countryPopups = false,
	formatCountryName,
	filters,
	stats,
	locale,
	formatGroupLabel,
	texts,
}: WorldMapProps) => {
	const clipId = useId();
	const cloudShadowId = useId();
	const beyondImageId = useId();
	const shapeByCode = new Map(geometry.shapes.map((shape) => [shape.code, shape]));
	const frameNames = Object.keys(geometry.frames);
	const baseName = frameNames[0];
	const baseFrame = baseName ? geometry.frames[baseName] : undefined;
	if (!baseFrame) {
		return null;
	}

	const anchors = entries.flatMap((entry): WorldMapAnchor<WorldMapEntry>[] => {
		const code = entry.countryCode?.toLowerCase();
		if (entry.coordinates) {
			const point = projectWorldMapPoint(geometry, entry.coordinates.longitude, entry.coordinates.latitude);

			return point ? [{ ...point, entry }] : [];
		}
		// Countries too small for a path at this scale still carry a centre
		const centre = code ? (shapeByCode.get(code) ?? geometry.anchors?.[code]) : undefined;

		return centre ? [{ x: centre.x, y: centre.y, countryCode: code, entry }] : [];
	});

	const regionFrame = widenWorldMapFrame(baseFrame, anchors);
	// An entry the region leaves off must not stretch the crop either
	const mapFrame =
		fit === 'entries'
			? fitWorldMapFrame(
					regionFrame,
					anchors.filter((anchor) => isInWorldMapFrame(regionFrame, anchor)),
				)
			: regionFrame;

	// What falls outside the frame stays off the map; the horizontal margin keeps widened outliers in
	const inFrame = anchors.filter(
		({ x, y }) =>
			x >= mapFrame.x &&
			x <= mapFrame.x + mapFrame.width &&
			y >= mapFrame.y - mapFrame.height * 0.01 &&
			y <= mapFrame.y + mapFrame.height * 1.01,
	);
	// West to east: the order of the reveal and of the tab stops
	const toGroups = (subset: WorldMapAnchor<WorldMapEntry>[]): WorldMapStageGroup[] =>
		groupWorldMapAnchors(subset, mapFrame.width * CLUSTER_RADIUS_SHARE)
			.sort((a, b) => a.x - b.x || a.y - b.y)
			.map((group) => {
				const liftCode = group.countryCode ?? singleCountryOf(group.entries);

				return {
					id: group.id,
					x: group.x,
					y: group.y,
					countryCode: liftCode,
					// With country cards on, a cluster also names its country, so the combined list reads clearly
					title: countryPopups && liftCode ? formatCountryName?.(liftCode) : undefined,
					label: group.entries.length > 1 ? formatGroupLabel(group.entries.length, group.entries) : undefined,
					entries: group.entries.map(toStageEntry),
				};
			});

	// One card per country, anchored at its visual centre, listing everyone in it
	const toCountryGroups = (subset: WorldMapAnchor<WorldMapEntry>[]): WorldMapStageGroup[] => {
		const byCountry = new Map<string, { entries: WorldMapEntry[]; sumX: number; sumY: number }>();
		for (const { entry, x, y } of subset) {
			const code = entry.countryCode?.toLowerCase();
			if (code) {
				const bucket = byCountry.get(code) ?? { entries: [], sumX: 0, sumY: 0 };
				bucket.entries.push(entry);
				bucket.sumX += x;
				bucket.sumY += y;
				byCountry.set(code, bucket);
			}
		}

		return [...byCountry]
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([code, { entries: list, sumX, sumY }]) => {
				// A crop can cut the country's centre off; the card then anchors on its entries instead
				const shape = shapeByCode.get(code);
				const centre =
					shape && isInWorldMapFrame(mapFrame, shape)
						? shape
						: { x: Math.round((sumX / list.length) * 10) / 10, y: Math.round((sumY / list.length) * 10) / 10 };

				return {
					// Not `country-<code>`: the anchor groups already use that for country-centred entries
					id: `country-card-${code}`,
					x: centre.x,
					y: centre.y,
					countryCode: code,
					title: formatCountryName?.(code),
					label: formatGroupLabel(list.length, list),
					entries: list.map(toStageEntry),
				};
			});
	};

	const groups = toGroups(inFrame);
	// Only what the region shows counts: a filter whose entries all lie off this map would show an empty one
	const presentKinds = new Set(inFrame.flatMap(({ entry }) => entry.kind ?? []));
	const matchingFilters = (filters ?? []).filter((filter) => !filter.kind || presentKinds.has(filter.kind));
	const stageFilters: WorldMapStageFilter[] | undefined =
		matchingFilters.filter(({ kind }) => kind).length >= 2
			? matchingFilters.map((filter) => {
					const subset = filter.kind ? inFrame.filter(({ entry }) => entry.kind === filter.kind) : null;

					return {
						id: filter.kind ?? 'all',
						label: filter.label,
						groups: subset ? toGroups(subset) : undefined,
						countryGroups: subset && countryPopups ? toCountryGroups(subset) : undefined,
						highlightCodes: filter.highlightedCountries?.map((code) => code.toLowerCase()),
					};
				})
			: undefined;

	const highlightCodes = new Set(highlightedCountries.map((code) => code.toLowerCase()));
	const highlights = geometry.shapes.filter(({ code }) => highlightCodes.has(code));
	const displayMode: Exclude<WorldMapDisplay, 'auto'> =
		display === 'auto'
			? groups.length <= AUTO_PILL_GROUPS && inFrame.length <= AUTO_PILL_ENTRIES
				? 'pills'
				: 'markers'
			: display;
	// The world's land ends inside its frame; every regional crop cuts land off and gets rounded corners
	const cropped = geometry.projection.type !== 'mercator' || fit === 'entries';

	const isSatellite = appearance === 'satellite';
	const primaryName = frameNames[0];
	const primaryFrame = primaryName ? geometry.frames[primaryName] : undefined;
	// Where the primary frame, which the satellite image fills, lies in the frame that is shown
	const imageBox = primaryFrame
		? {
				left: `${((primaryFrame.x - mapFrame.x) / mapFrame.width) * 100}%`,
				top: `${((primaryFrame.y - mapFrame.y) / mapFrame.height) * 100}%`,
				width: `${(primaryFrame.width / mapFrame.width) * 100}%`,
				height: `${(primaryFrame.height / mapFrame.height) * 100}%`,
			}
		: undefined;
	// Entries just off the region widen the frame past the image. Their countries get a plain colour there; the rest of
	// the land still ends with the image, as the geometry is cut off not far beyond it
	const shownCodes = new Set(inFrame.map(({ entry }) => entry.countryCode?.toLowerCase()));
	const landBeyondImage =
		isSatellite && primaryFrame
			? geometry.shapes.filter(
					({ code, x }) => shownCodes.has(code) && (x < primaryFrame.x || x > primaryFrame.x + primaryFrame.width),
				)
			: [];
	const imageShare = primaryFrame ? primaryFrame.width / mapFrame.width : 1;
	// One path of every shape: their union clips the satellite image and the clouds to the land
	const outline = isSatellite ? geometry.shapes.map(({ d }) => d).join('') : '';
	const cloudTiles = [0, 1].map((tile) => (
		<NextImage
			key={tile}
			src={CLOUDS_SRC}
			alt=""
			width={CLOUDS_SIZE.width}
			height={CLOUDS_SIZE.height}
			sizes={`${Math.round(imageShare * 1800)}px`}
			className="h-full w-auto max-w-none"
		/>
	));

	return (
		<WorldMapStage
			label={label}
			appearance={appearance}
			frame={mapFrame}
			cropped={cropped}
			highlights={highlights.map(({ code, d }) => ({ code, d }))}
			groups={groups}
			countryGroups={countryPopups ? toCountryGroups(inFrame) : undefined}
			filters={stageFilters}
			displayMode={displayMode}
			pillContent={pillContent}
			interactive={interactive}
			animated={animated}
			navigation={interactive && navigation}
			stats={stats?.(inFrame.map(({ entry }) => entry))}
			locale={locale}
			texts={texts}
			overlay={
				isSatellite && clouds && imageBox ? (
					<div className="pointer-events-none absolute" style={imageBox} aria-hidden>
						<div className="size-full overflow-hidden" style={{ clipPath: `url(#${clipId})` }}>
							{CLOUD_BANDS.map(({ mask, motion }) => (
								<div key={mask} className={`absolute inset-0 ${mask}`}>
									{/* Taller than the map, so that its edges stay out of sight while it sways */}
									{/* A still map keeps the clouds, only their drift stops */}
									<div className={`absolute -top-[5%] h-[110%] w-max motion-reduce:animate-none ${animated ? motion : ''}`}>
										{/* The shadow the clouds cast on the land: the same tiles, a little to the lower right */}
										<div
											className="absolute inset-0 flex translate-x-[0.5%] translate-y-[2.4%] opacity-60"
											style={{ filter: `url(#${cloudShadowId})` }}
										>
											{cloudTiles}
										</div>
										<div className="flex h-full opacity-80">{cloudTiles}</div>
									</div>
								</div>
							))}
						</div>
					</div>
				) : undefined
			}
		>
			{isSatellite && primaryFrame && imageBox ? (
				<>
					<svg width="0" height="0" className="absolute" aria-hidden>
						<clipPath id={clipId} clipPathUnits="objectBoundingBox">
							<path
								d={outline}
								transform={`scale(${1 / primaryFrame.width} ${1 / primaryFrame.height}) translate(${-primaryFrame.x} ${-primaryFrame.y})`}
							/>
						</clipPath>
						{/* Turns the clouds into their shadow: only the denser parts cast one, soft and in the dark brand colour */}
						<filter id={cloudShadowId} colorInterpolationFilters="sRGB">
							<feComponentTransfer in="SourceAlpha">
								<feFuncA type="linear" slope="1.6" intercept="-0.25" />
							</feComponentTransfer>
							<feGaussianBlur stdDeviation="3" result="shape" />
							<feFlood className="[flood-color:hsl(var(--primary))]" />
							<feComposite in2="shape" operator="in" />
						</filter>
					</svg>
					<div className="drop-shadow-card absolute drop-shadow-(color:--map-shadow)" style={imageBox} aria-hidden>
						<div className="relative size-full" style={{ clipPath: `url(#${clipId})` }}>
							<NextImage
								src={satelliteSrcOf(primaryName ?? 'world')}
								alt=""
								fill
								sizes={`(min-width: 1024px) ${Math.round(imageShare * 50)}vw, ${Math.round(imageShare * 100)}vw`}
							/>
						</div>
					</div>
					{landBeyondImage.length > 0 ? (
						<svg
							viewBox={`${mapFrame.x} ${mapFrame.y} ${mapFrame.width} ${mapFrame.height}`}
							className="absolute inset-0 size-full"
							aria-hidden
						>
							<clipPath id={beyondImageId}>
								<rect
									x={mapFrame.x}
									y={mapFrame.y}
									width={Math.max(0, primaryFrame.x - mapFrame.x)}
									height={mapFrame.height}
								/>
								<rect
									x={primaryFrame.x + primaryFrame.width}
									y={mapFrame.y}
									width={mapFrame.width}
									height={mapFrame.height}
								/>
							</clipPath>
							<path
								d={landBeyondImage.map(({ d }) => d).join('')}
								clipPath={`url(#${beyondImageId})`}
								className="fill-primary/60 [fill-rule:evenodd]"
							/>
						</svg>
					) : null}
				</>
			) : null}
			<svg
				viewBox={`${mapFrame.x} ${mapFrame.y} ${mapFrame.width} ${mapFrame.height}`}
				className={
					isSatellite
						? 'absolute inset-0 size-full overflow-visible'
						: 'drop-shadow-card absolute inset-0 size-full overflow-visible drop-shadow-(color:--map-shadow)'
				}
				aria-hidden
			>
				<g
					className={[
						'stroke-1 [fill-rule:evenodd] [stroke-linejoin:round]',
						'[&>path]:fill-(--map-land) [&>path]:stroke-(--map-line) [&>path]:[vector-effect:non-scaling-stroke]',
						'[&>path]:transition-[fill,stroke] [&>path]:duration-200 motion-reduce:[&>path]:transition-none',
						// Touch screens keep :hover on the last tapped element
						'[@media(hover:hover)]:[&>path:hover]:fill-[color-mix(in_srgb,var(--map-tint)_var(--map-hover),var(--map-land))]',
						'[@media(hover:hover)]:[&>path:hover]:stroke-(--map-line-hover)',
					].join(' ')}
				>
					{geometry.shapes.map((shape) => (
						<path key={shape.code} data-country={shape.code} d={shape.d} />
					))}
				</g>
			</svg>
		</WorldMapStage>
	);
};

const toStageEntry = (entry: WorldMapEntry): WorldMapStageEntry => ({
	id: entry.id,
	name: entry.name,
	shortName: entry.shortName,
	detail: entry.detail,
	image: entry.image,
	imageShape: entry.imageShape ?? 'portrait',
	href: entry.href,
});

// The country a cluster lifts while hovered, when all its entries agree on one
const singleCountryOf = (entries: WorldMapEntry[]) => {
	const codes = new Set(entries.map((entry) => entry.countryCode?.toLowerCase() ?? ''));
	const [first] = codes;

	return codes.size === 1 && first ? first : undefined;
};
