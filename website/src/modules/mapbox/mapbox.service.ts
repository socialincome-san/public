import {
	getCountryStaticMapUrl as buildCountryStaticMapUrl,
	type MapboxMapVariant,
	type MapboxMarker,
} from '@/integrations/mapbox/mapbox.integration';
import type { Result } from '@/lib/result';

export const getCountryStaticMapUrl = async (
	accessToken: string,
	isoCode: string,
	variant: MapboxMapVariant,
	marker?: MapboxMarker,
): Promise<Result<string | null>> => buildCountryStaticMapUrl({ accessToken, isoCode, variant, marker });
