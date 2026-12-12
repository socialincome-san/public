import { StoryblokPreviewSyncer } from '@/components/storyblok/storyblok-preview-syncer';
import { WebsiteLanguage } from '@/lib/i18n/utils';
import { buildPreviewCacheKey, getPreviewCache } from '@/lib/storyblok/preview/preview-cache';
import { getStoryblokPreviewToken, verifyStoryblokPreviewToken } from '@/lib/storyblok/preview/preview-token';
import type { ISbStoryData } from '@storyblok/js';
import { notFound } from 'next/navigation';
import { ReactNode } from 'react';

type Props<TStory extends ISbStoryData<{ component: string }>> = {
	storyPath: string;
	// The content type of the story, so a cached editor story of another type is not rendered as this one.
	component: TStory['content']['component'];
	lang: WebsiteLanguage;
	previewRoutePath: string;
	searchParams: Record<string, string | undefined>;
	loadStory: (storyPath: string, lang: WebsiteLanguage) => Promise<TStory | null>;
	renderStory: (story: TStory) => Promise<ReactNode> | ReactNode;
};

const isStoryOfComponent = <TStory extends ISbStoryData<{ component: string }>>(
	value: unknown,
	component: TStory['content']['component'],
): value is TStory =>
	typeof value === 'object' &&
	value !== null &&
	'content' in value &&
	typeof value.content === 'object' &&
	value.content !== null &&
	'component' in value.content &&
	value.content.component === component;

export const StoryblokPreviewStory = async <TStory extends ISbStoryData<{ component: string }>>({
	storyPath,
	component,
	lang,
	previewRoutePath,
	searchParams,
	loadStory,
	renderStory,
}: Props<TStory>) => {
	const isVisualEditor = !!searchParams._storyblok;
	let token: string | undefined;
	let timestamp: string | undefined;
	let cachedStory: TStory | undefined;

	if (isVisualEditor) {
		const previewToken = getStoryblokPreviewToken(searchParams);
		token = previewToken.token;
		timestamp = previewToken.timestamp;

		if (!verifyStoryblokPreviewToken(token, timestamp)) {
			console.error('[Storyblok preview] TOKEN_REJECTED', {
				storyPath,
				lang,
				previewRoutePath,
				tokenPresent: !!token,
				timestampPresent: !!timestamp,
			});

			return notFound();
		}

		if (token) {
			const cacheKey = buildPreviewCacheKey(token, previewRoutePath);
			const cached = getPreviewCache(cacheKey);
			if (isStoryOfComponent<TStory>(cached, component)) {
				cachedStory = cached;
			}
		}
	}

	const story = cachedStory ?? (await loadStory(storyPath, lang));
	if (!story) {
		console.error('[Storyblok preview] STORY_LOAD_FAILED', {
			storyPath,
			lang,
			previewRoutePath,
			isVisualEditor,
		});

		return notFound();
	}

	const renderedStory = await renderStory(story);
	if (!isVisualEditor || !token || !timestamp) {
		return renderedStory;
	}

	return (
		<>
			<StoryblokPreviewSyncer previewToken={token} previewTimestamp={timestamp} previewRoutePath={previewRoutePath} />
			{renderedStory}
		</>
	);
};
