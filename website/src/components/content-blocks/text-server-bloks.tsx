import { DownloadsInText } from '@/components/content-blocks/downloads-in-text';
import { PeoplePillBlock } from '@/components/content-blocks/people-pill';
import type { ServerBloks } from '@/components/storyblok/rich-text/rich-text.types';
import type { Downloads, PeoplePill, Text } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getRichTextBloks } from '@/lib/storyblok/storyblok-richtext';

type Context = {
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	circleSlug?: string;
};

const isServerBlok = (blok: unknown): blok is Downloads | PeoplePill =>
	typeof blok === 'object' &&
	blok !== null &&
	'component' in blok &&
	(blok.component === 'downloads' || blok.component === 'peoplePill') &&
	'_uid' in blok &&
	typeof blok._uid === 'string';

// The text of a text block renders on the client, but these blocks load their data on the server
export const renderTextServerBloks = ({ content }: Text, { lang, currency, circleSlug }: Context): ServerBloks =>
	content
		? Object.fromEntries(
				getRichTextBloks(content)
					.filter(isServerBlok)
					.map((blok) => [
						blok._uid,
						blok.component === 'downloads' ? (
							<DownloadsInText key={blok._uid} blok={blok} lang={lang} currency={currency} />
						) : (
							<PeoplePillBlock
								key={blok._uid}
								blok={blok}
								lang={lang}
								currency={currency}
								circleSlug={circleSlug}
								placement="article"
							/>
						),
					]),
			)
		: {};
