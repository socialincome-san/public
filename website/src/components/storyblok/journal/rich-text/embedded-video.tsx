import type { EmbeddedVideo } from '@/generated/storyblok/types/109655/storyblok-components';
import { getMuxPosterUrl, VimeoVideoMatchAndExtract, YouTubeVideoMatchAndExtract } from '@/lib/utils/url-video-parser';
import MuxVideo from '@mux/mux-video-react';
import { Embed } from '@socialincome/design-system/data-display/embed/embed';
import { useTranslations } from 'next-intl';

const videoMatchers = [new YouTubeVideoMatchAndExtract(), new VimeoVideoMatchAndExtract()];

const POSTER_WIDTH = 1280;

export const EmbeddedVideoPlayer = ({ caption, muxPlaybackId, url }: EmbeddedVideo) => {
	const t = useTranslations('website-common');
	const embedUrl = url ? videoMatchers.map((matcher) => matcher.parseUrl(url)).find(Boolean) : undefined;

	if (embedUrl) {
		return (
			<div className="my-8">
				<Embed src={embedUrl} title={t('embedded-video.player-label')} caption={caption} />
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
					aria-label={t('embedded-video.player-label')}
					poster={getMuxPosterUrl(muxPlaybackId, POSTER_WIDTH)}
					disableCookies
					// Mux would otherwise send playback analytics without the visitor's consent
					disableTracking
					controls
					preload="none"
					playsInline
				/>
			</Embed>
		</div>
	);
};
