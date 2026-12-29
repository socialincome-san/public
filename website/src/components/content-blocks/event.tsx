import { blockMargins } from '@/components/content-blocks/block-margins';
import { loadEventCards } from '@/components/content-blocks/event-cards';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getEventsByUuidsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import type { EventContent } from '@/modules/storyblok-content/storyblok-content.types';
import { EventCard } from '@socialincome/design-system/data-display/event-card/event-card';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import type { ISbStoryData } from '@storyblok/js';
import { storyblokEditable } from '@storyblok/react';

// Mirrors the `eventBlock` component in Storyblok. Replace it with the generated type the next time the Storyblok
// types are regenerated.
export type EventBlok = {
	event?: ISbStoryData<EventContent> | string;
	format?: '' | 'wide' | 'poster' | 'small';
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'eventBlock';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

type Props = {
	blok: EventBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	// On a page the block has margins of its own, in a journal article those of the text around it
	placement?: 'page' | 'article';
};

// A card alone on a page keeps the width it has among others
const PAGE_WIDTH = {
	wide: undefined,
	poster: 'max-w-sm',
	small: 'max-w-2xl',
};

export const EventBlock = async ({ blok, lang, currency, placement = 'page' }: Props) => {
	// Always by uuid: an event resolved with its page comes without its own people, gallery and article
	const uuid = typeof blok.event === 'string' ? blok.event : blok.event?.uuid;
	if (!uuid) {
		return null;
	}
	const result = await getEventsByUuidsAction({ language: lang, values: [uuid] });
	if (!result.success) {
		return null;
	}
	const { cards, labels } = await loadEventCards(result.data, lang, currency);
	const card = cards.at(0);
	if (!card) {
		return null;
	}
	const format = blok.format === 'wide' || blok.format === 'poster' ? blok.format : 'small';
	const eventCard = <EventCard event={card.event} format={format} labels={labels} />;

	if (placement === 'article') {
		return (
			<div className="not-prose my-8" {...storyblokEditable(blok)}>
				{eventCard}
			</div>
		);
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<div className={PAGE_WIDTH[format]}>{eventCard}</div>
		</BlockWrapper>
	);
};
