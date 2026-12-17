import type { EmbeddedVideo } from '@/generated/storyblok/types/109655/storyblok-components';
import { getMuxPosterUrl, VimeoVideoMatchAndExtract, YouTubeVideoMatchAndExtract } from '@/lib/utils/url-video-parser';
import MuxVideo from '@mux/mux-video-react';

const videoMatchers = [new YouTubeVideoMatchAndExtract(), new VimeoVideoMatchAndExtract()];

const POSTER_WIDTH = 1280;

export const EmbeddedVideoPlayer = ({ caption, muxPlaybackId, url, _uid }: EmbeddedVideo) => {
	const embedUrl = url ? videoMatchers.map((matcher) => matcher.parseUrl(url)).find(Boolean) : undefined;

	// Mux's iframe player shows the title from the video's Mux metadata and has no way to hide it
	const player = embedUrl ? (
		<iframe
			key={`embedded-video-${_uid}`}
			src={embedUrl}
			title="Video player"
			sandbox="allow-scripts allow-same-origin allow-presentation"
			allow="fullscreen"
			loading="lazy"
			className="aspect-video w-full rounded-xl border-0"
		/>
	) : !url && muxPlaybackId ? (
		<MuxVideo
			playbackId={muxPlaybackId}
			poster={getMuxPosterUrl(muxPlaybackId, POSTER_WIDTH)}
			disableCookies
			controls
			preload="metadata"
			playsInline
			className="aspect-video w-full rounded-xl"
		/>
	) : null;

	if (!player) {
		return null;
	}

	return (
		<figure className="my-8 w-full">
			{player}
			{caption && <figcaption className="text-muted-foreground mt-3 text-sm">{caption}</figcaption>}
		</figure>
	);
};
