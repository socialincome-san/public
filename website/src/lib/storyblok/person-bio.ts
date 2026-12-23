import type { StoryblokRichTextDoc } from '@/generated/storyblok/types/storyblok';
import { isRichTextDoc, storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';

/** The bio of a person as rich text, or nothing when it is empty. Stories saved before the field became rich text hold a plain string. */
export const getBioDocument = (bio: unknown): StoryblokRichTextDoc | undefined => {
	if (isRichTextDoc(bio)) {
		// PersonBio leaves tables out, so their text alone must not count as a bio
		const shown = { ...bio, content: bio.content.filter((node) => node.type !== 'table') };

		return storyblokRichtextToPlainText(shown) ? shown : undefined;
	}
	const text = typeof bio === 'string' ? bio.trim() : '';

	return text ? { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } : undefined;
};

/** The bio as plain text, e.g. for a page description or a short preview. Empty when there is no bio. */
export const getBioText = (bio: unknown) => {
	const document = getBioDocument(bio);

	return document ? storyblokRichtextToPlainText(document) : '';
};
