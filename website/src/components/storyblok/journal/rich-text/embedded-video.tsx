import type { EmbeddedVideo } from '@/generated/storyblok/types/109655/storyblok-components';
import { getMuxPosterUrl, VimeoVideoMatchAndExtract, YouTubeVideoMatchAndExtract } from '@/lib/utils/url-video-parser';
import MuxVideo from '@mux/mux-video-react';
import { Embed } from '@socialincome/design-system/data-display/embed/embed';

const videoMatchers = [new YouTubeVideoMatchAndExtract(), new VimeoVideoMatchAndExtract()];

const POSTER_WIDTH = 1280;

export const EmbeddedVideoPlayer = ({ caption, muxPlaybackId, url }: EmbeddedVideo) => {
	const embedUrl = url ? videoMatchers.map((matcher) => matcher.parseUrl(url)).find(Boolean) : undefined;

	if (embedUrl) {
		return (
			<div className="my-8">
				<Embed src={embedUrl} title="Video player" caption={caption} />
			</div>
		);
	}

	if (url || !muxPlaybackId) {
		return null;
	}

	// Not Mux's iframe player: it shows the title from the video's Mux metadata and has no way to hide it
	return (
		<div className="my-8">
			<Embed caption={caption}>
				<MuxVideo
					playbackId={muxPlaybackId}
					poster={getMuxPosterUrl(muxPlaybackId, POSTER_WIDTH)}
					disableCookies
					controls
					preload="metadata"
					playsInline
				/>
			</Embed>
		</div>
	);
};
