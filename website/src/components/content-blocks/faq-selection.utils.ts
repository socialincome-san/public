import type { Faq, FaqSelection, Page, TwoColumn } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokRichtext } from '@/generated/storyblok/types/storyblok';
import { storyblokRichtextToPlainText } from '@/lib/storyblok/storyblok-richtext';
import type { FaqStructuredDataItem } from '@/lib/utils/structured-data';
import type { ISbStoryData } from '@storyblok/js';

export type FaqItem = {
	id: string;
	question: StoryblokRichtext;
	answer?: StoryblokRichtext;
};

export const resolveFaqItems = (questions: FaqSelection['questions'] | ISbStoryData<Faq>[]): FaqItem[] => {
	const items: FaqItem[] = [];

	for (const questionReference of questions) {
		if (typeof questionReference === 'string') {
			continue;
		}

		const { answer, question } = questionReference.content;

		if (!question) {
			continue;
		}

		items.push({
			id: questionReference.uuid,
			question,
			answer,
		});
	}

	return items;
};

type FaqContainerBlock = Page['content'][number] | TwoColumn['leftColumn'][number] | TwoColumn['rightColumn'][number];

const collectFaqBlocks = (blocks: readonly FaqContainerBlock[] | undefined): FaqSelection[] => {
	const faqBlocks: FaqSelection[] = [];

	for (const block of blocks ?? []) {
		if (block.component === 'faqSelection') {
			faqBlocks.push(block);
		} else if (block.component === 'twoColumn') {
			faqBlocks.push(...collectFaqBlocks(block.leftColumn), ...collectFaqBlocks(block.rightColumn));
		}
	}

	return faqBlocks;
};

export const extractPageFaqStructuredDataItems = (
	blocks: readonly FaqContainerBlock[] | undefined,
): FaqStructuredDataItem[] => {
	const entries: FaqStructuredDataItem[] = [];

	for (const block of collectFaqBlocks(blocks)) {
		for (const item of resolveFaqItems(block.questions)) {
			if (!item.answer) {
				continue;
			}

			const question = storyblokRichtextToPlainText(item.question);
			const answer = storyblokRichtextToPlainText(item.answer);

			if (question && answer) {
				entries.push({ question, answer });
			}
		}
	}

	return entries;
};
