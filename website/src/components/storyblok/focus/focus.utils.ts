import type { Focus } from '@/generated/storyblok/types/109655/storyblok-components';
import type { FocusStory } from './focus.types';

export const isFocusStory = (value: unknown): value is FocusStory =>
	typeof value === 'object' &&
	value !== null &&
	'uuid' in value &&
	typeof value.uuid === 'string' &&
	value.uuid !== '' &&
	'content' in value &&
	typeof value.content === 'object' &&
	value.content !== null &&
	'component' in value.content &&
	typeof value.content.component === 'string' &&
	value.content.component.toLowerCase() === 'focus';

const getFocusContentSlug = (focus: Focus) => focus.portalSlug.trim();

export const getFocusSlug = (focus: FocusStory) => {
	const fullSlugTail = focus.full_slug?.split('/').at(-1);

	return fullSlugTail ?? focus.slug;
};

export const getFocusTitle = (focus: Focus) => {
	const title = focus.title.trim();
	const slug = getFocusContentSlug(focus);

	return title || slug;
};

export const getFocusText = (focus: Focus) => {
	return focus.text?.trim() ?? '';
};
