/** The query parameter that names the event whose details a page opens. */
export const EVENT_PARAM = 'event';

/** A link for the page an `EventCard` of the event is on: it opens the details there. */
export const eventHref = (slug: string) => `?${new URLSearchParams({ [EVENT_PARAM]: slug })}`;
