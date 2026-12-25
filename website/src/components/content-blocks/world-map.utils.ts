import type { CountryCode } from '@/generated/prisma/enums';
import type { Person, University } from '@/generated/storyblok/types/109655/storyblok-components';
import { getWebsiteBasePath, type WebsiteCurrency, type WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsitePersonLink,
	formatStoryblokUrlDirect,
	getOptionCode,
	getPersonDisplayName,
} from '@/lib/storyblok/storyblok-utils';
import { toCountryCode } from '@/lib/types/country';
import type { WorldMapEntry } from '@socialincome/design-system/data-display/world-map/world-map';
import type { WorldMapGeometry } from '@socialincome/design-system/data-display/world-map/world-map-geometry';
import type { ISbStoryData } from '@storyblok/js';

export type WorldMapFocus = 'world' | 'africa' | 'europe' | 'northAmerica' | 'southAmerica' | 'asia' | 'oceania';

export const WORLD_MAP_SIZE_CLASSES = {
	compact: 'max-w-xl',
	standard: 'max-w-3xl',
	large: 'max-w-5xl',
	// The full width of the block, up to the site's content width
	xl: '',
} as const;

// Each focus loads only its own pre-projected geometry
export const loadWorldMapGeometry = async (focus: WorldMapFocus): Promise<WorldMapGeometry> => {
	switch (focus) {
		case 'africa':
			return (await import('@socialincome/design-system/data-display/world-map/geometry/africa')).WORLD_MAP_AFRICA;
		case 'europe':
			return (await import('@socialincome/design-system/data-display/world-map/geometry/europe')).WORLD_MAP_EUROPE;
		case 'northAmerica':
			return (await import('@socialincome/design-system/data-display/world-map/geometry/north-america'))
				.WORLD_MAP_NORTH_AMERICA;
		case 'southAmerica':
			return (await import('@socialincome/design-system/data-display/world-map/geometry/south-america'))
				.WORLD_MAP_SOUTH_AMERICA;
		case 'asia':
			return (await import('@socialincome/design-system/data-display/world-map/geometry/asia')).WORLD_MAP_ASIA;
		case 'oceania':
			return (await import('@socialincome/design-system/data-display/world-map/geometry/oceania')).WORLD_MAP_OCEANIA;
		case 'world':
			return (await import('@socialincome/design-system/data-display/world-map/geometry/world')).WORLD_MAP_WORLD;
	}
};

// Shown at up to 36px, sharp on high-density screens
const PORTRAIT_SIZE = 120;

const nonEmpty = (value: string | undefined): string | undefined => (value?.trim() ? value : undefined);

const toCoordinates = (latitudeField: string | undefined, longitudeField: string | undefined) => {
	// Whitespace-only fields count as missing: Number('  ') is 0, which would drop the entry into the sea
	const latitude = latitudeField?.trim();
	const longitude = longitudeField?.trim();
	const lat = Number(latitude);
	const lng = Number(longitude);

	return latitude && longitude && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
		? { latitude: lat, longitude: lng }
		: undefined;
};

export const toUniversityEntries = (
	universities: ISbStoryData<University>[],
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
	countryName: (code: CountryCode) => string,
): WorldMapEntry[] =>
	universities.flatMap(({ uuid, content }) => {
		const countryCode = toCountryCode(getOptionCode(content.country));
		const coordinates = toCoordinates(content.latitude, content.longitude);
		// A university with neither coordinates nor a country has no place on the map
		if (!coordinates && !countryCode) {
			return [];
		}

		return [
			{
				id: uuid,
				name: content.name,
				shortName: nonEmpty(content.shortName) ?? content.name,
				detail: [content.city, countryCode ? countryName(countryCode) : undefined].filter(Boolean).join(', ') || undefined,
				image: content.logoIcon?.filename ? { src: content.logoIcon.filename } : undefined,
				imageShape: 'logo' as const,
				kind: 'university',
				// The universities page of the site, like the affiliation pills on person pages
				href: `${getWebsiteBasePath(lang, currency)}/universities`,
				coordinates,
				countryCode: countryCode?.toLowerCase(),
			},
		];
	});

export const toVolunteerEntries = (
	persons: ISbStoryData<Person>[],
	lang: WebsiteLanguage,
	currency: WebsiteCurrency,
	countryName: (code: CountryCode) => string,
): WorldMapEntry[] =>
	persons.flatMap((person) => {
		const { content } = person;
		// Guest authors and other people without a volunteer status stay off the map
		if (!content.volunteerStatus) {
			return [];
		}
		const countryCode = toCountryCode(getOptionCode(content.country));
		// The map places volunteers by country only, never by an exact address
		if (!countryCode) {
			return [];
		}
		const { avatar } = content;

		return [
			{
				id: person.uuid,
				name: getPersonDisplayName(person),
				shortName: nonEmpty(content.firstName),
				detail: countryName(countryCode),
				// The map renders portraits in a plain <img>, so the URL itself has to carry the size and crop
				image: avatar?.filename
					? { src: formatStoryblokUrlDirect(avatar.filename, PORTRAIT_SIZE, PORTRAIT_SIZE, avatar.focus) }
					: undefined,
				imageShape: 'portrait' as const,
				kind: 'volunteer',
				href: createWebsitePersonLink(person.slug, lang, currency),
				countryCode: countryCode.toLowerCase(),
			},
		];
	});
