import { toWebsiteLanguage } from '@/lib/i18n/utils';
import { buildEventCalendarFile, getEventTiming } from '@/lib/storyblok/storyblok-event';
import { slugify } from '@/lib/utils/string-utils';
import { getEventsByUuidsAction } from '@/modules/storyblok-content/storyblok-content.actions';

/** The calendar file behind "Add to calendar" on an event, in the language given as `?lang=`. */
export const GET = async (request: Request, { params }: { params: Promise<{ uuid: string }> }) => {
	const { uuid } = await params;
	const language = toWebsiteLanguage(new URL(request.url).searchParams.get('lang') ?? '');
	const result = await getEventsByUuidsAction({ language, values: [uuid] });
	const story = result.success ? result.data.at(0) : undefined;
	const timing = story ? getEventTiming(story.content) : undefined;
	if (!story || !timing) {
		return Response.json({ error: 'Event not found.' }, { status: 404 });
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
			description: text(description),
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
