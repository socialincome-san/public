import { blockMargins } from '@/components/content-blocks/block-margins';
import { loadEventCards } from '@/components/content-blocks/event-cards';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { sortEventsByStart } from '@/lib/storyblok/storyblok-event';
import { getEventsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { EventList } from '@socialincome/design-system/data-display/event-list/event-list';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';

// Mirrors the `eventList` component in Storyblok. Replace it with the generated type the next time the Storyblok
// types are regenerated.
export type EventListBlok = {
	heading?: string;
	show?: '' | 'upcoming' | 'past';
	format?: '' | 'wide' | 'poster';
	// Only for past events
	viewSwitch?: boolean;
	marginTop?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	marginBottom?: '' | 'none' | 'sm' | 'md' | 'lg' | 'xl';
	component: 'eventList';
	_uid: string;
	_editable?: string | undefined;
	[k: string]: unknown;
};

type Props = {
	blok: EventListBlok;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const EventListBlock = async ({ blok, lang, currency }: Props) => {
	const result = await getEventsAction(lang);
	if (!result.success) {
		return null;
	}
	const { cards, labels, t } = await loadEventCards(result.data, lang, currency);
	const past = blok.show === 'past';
	const events = sortEventsByStart(
		cards.filter(({ event }) => event.upcoming !== past),
		past ? 'newest' : 'nearest',
	).map(({ event }) => event);
	// Nothing to show, nothing to announce: the heading goes with the list
	if (events.length === 0) {
		return null;
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			<EventList
				heading={blok.heading?.trim()}
				events={events}
				format={blok.format === 'wide' ? 'wide' : 'poster'}
				viewSwitch={
					past && blok.viewSwitch
						? { label: t('events.view-label'), cards: t('events.view-cards'), list: t('events.view-list') }
						: undefined
				}
				labels={labels}
			/>
		</BlockWrapper>
	);
};
