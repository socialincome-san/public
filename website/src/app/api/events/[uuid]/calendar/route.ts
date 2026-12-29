import { toWebsiteLanguage } from '@/lib/i18n/utils';
import { buildEventCalendarFile, getEventTiming } from '@/lib/storyblok/storyblok-event';
import { storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import { slugify } from '@/lib/utils/string-utils';
import { getEventsByUuidsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { z } from 'zod';

const notFound = () => Response.json({ error: 'Event not found.' }, { status: 404 });

/** The calendar file behind "Add to calendar" on an event, in the language given as `?lang=`. */
export const GET = async (request: Request, { params }: { params: Promise<{ uuid: string }> }) => {
	const { uuid } = await params;
	const language = toWebsiteLanguage(new URL(request.url).searchParams.get('lang') ?? '');
	if (!z.guid().safeParse(uuid).success) {
		return notFound();
	}
	const result = await getEventsByUuidsAction({ language, values: [uuid] });
	if (!result.success) {
		return Response.json({ error: 'Could not load the event.' }, { status: 503 });
	}
	const story = result.data.at(0);
	const timing = story ? getEventTiming(story.content) : undefined;
	if (!story || !timing) {
		return notFound();
	}
	const { title, description, place, city } = story.content;
	const text = (value: string | undefined) => {
		const trimmed = value?.trim();

		return trimmed?.length ? trimmed : undefined;
	};
	const name = text(title) ?? story.name;

	return new Response(
		buildEventCalendarFile({
			uid: story.uuid,
			title: name,
			description: description ? text(storyblokRichtextToPlainText(description)) : undefined,
			location: text(place) ?? text(city),
			changedAt: story.published_at ?? story.created_at,
			timing,
		}),
		{
			headers: {
				'Content-Type': 'text/calendar; charset=utf-8',
				'Content-Disposition': `attachment; filename="${slugify(name) || 'event'}.ics"`,
			},
		},
	);
};
