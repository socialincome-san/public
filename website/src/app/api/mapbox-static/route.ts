import { getCountryStaticMapUrl } from '@/modules/mapbox/mapbox.service';

const isMapboxMapVariant = (value: string): value is 'main' | 'inset' => value === 'main' || value === 'inset';

// Number('') would be 0, a real coordinate
const toCoordinate = (value: string | null) => (value ? Number(value) : NaN);

// Both coordinates or none; empty or out of range values are ignored
const parseMarker = (searchParams: URLSearchParams) => {
	const latitude = toCoordinate(searchParams.get('lat'));
	const longitude = toCoordinate(searchParams.get('lng'));

	return Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
		? { latitude, longitude }
		: undefined;
};

const MAP_IMAGE_CACHE_SECONDS = 60 * 60 * 24; // 24 hours
const MAP_IMAGE_CACHE_HEADER = `public, max-age=${MAP_IMAGE_CACHE_SECONDS}, s-maxage=${MAP_IMAGE_CACHE_SECONDS}, stale-while-revalidate=${MAP_IMAGE_CACHE_SECONDS}`;

export const GET = async (request: Request) => {
	const { searchParams } = new URL(request.url);
	const isoCode = searchParams.get('isoCode')?.trim();
	const variantParam = searchParams.get('variant')?.trim() ?? 'main';

	if (!isoCode) {
		return Response.json({ error: 'Missing isoCode query parameter.' }, { status: 400 });
	}

	if (!isMapboxMapVariant(variantParam)) {
		return Response.json({ error: 'Invalid map variant.' }, { status: 400 });
	}

	const mapboxToken = process.env.MAPBOX_TOKEN;

	if (!mapboxToken) {
		return Response.json({ error: 'Map service is not configured.' }, { status: 500 });
	}

	const mapResult = await getCountryStaticMapUrl(mapboxToken, isoCode, variantParam, parseMarker(searchParams));
	if (!mapResult.success || !mapResult.data) {
		return Response.json({ error: 'Unable to build map bounds.' }, { status: 404 });
	}
	const mapboxStaticImageUrl = mapResult.data;

	const mapboxResponse = await fetch(mapboxStaticImageUrl, {
		next: { revalidate: MAP_IMAGE_CACHE_SECONDS },
	});

	if (!mapboxResponse.ok || !mapboxResponse.body) {
		return Response.json({ error: 'Unable to generate map image.' }, { status: 502 });
	}

	const contentType = mapboxResponse.headers.get('content-type') ?? 'image/png';

	return new Response(mapboxResponse.body, {
		status: 200,
		headers: {
			'Cache-Control': MAP_IMAGE_CACHE_HEADER,
			'Content-Type': contentType,
		},
	});
};
