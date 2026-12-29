type VideoMatchAndExtract = {
	parseUrl(string: string): string | null;
};

export class VimeoVideoMatchAndExtract implements VideoMatchAndExtract {
	regex = /(http|https)?:\/\/(www\.)?vimeo.com\/(?:channels\/(?:\w+\/)?|groups\/([^/]*)\/videos\/|)(\d+)(?:|\/\?)/i;
	urlCreate = (videoId: string) => `https://player.vimeo.com/video/${videoId}?dnt=1`;

	parseUrl(url: string): string | null {
		const match = url.match(this.regex);
		if (match?.[4]) {
			return this.urlCreate(match[4]);
		}

		return null;
	}
}

export class YouTubeVideoMatchAndExtract implements VideoMatchAndExtract {
	regex =
		/^(?:https?:\/\/)?(?:www\.)?(?:m\.)?(?:youtube(?:-nocookie)?\.com\/(?:.*?[?&]v=|embed\/|v\/|e\/|shorts\/|live\/|.*\/)|youtu\.be\/(?:.*\/)?)?([a-zA-Z0-9_-]{11})/i;
	urlCreate = (videoId: string) => `https://www.youtube-nocookie.com/embed/${videoId}`;

	parseUrl(url: string): string | null {
		const match = url.match(this.regex);
		if (match?.[1]) {
			return this.urlCreate(match[1]);
		}

		return null;
	}
}

// Editors paste either the playback ID or a player or stream link
export const normalizeMuxPlaybackId = (value: string): string | null => {
	const trimmed = value.trim();
	if (!trimmed) {
		return null;
	}

	return trimmed.match(/player\.mux\.com\/([^/?#]+)/)?.[1] ?? trimmed.match(/stream\.mux\.com\/([^/.?#]+)/)?.[1] ?? trimmed;
};

// Without a time, Mux uses the thumbnail picked for the asset, else the middle of the video
export const getMuxPosterUrl = (playbackId: string, width: number) =>
	`https://image.mux.com/${playbackId}/thumbnail.webp?width=${width}`;
