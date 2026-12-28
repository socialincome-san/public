import { loadPersonPastEvents } from '@/components/content-blocks/event-cards';
import { PersonProfile } from '@/components/storyblok/journal/person-profile';
import { StoryblokPreviewStory } from '@/components/storyblok/storyblok-preview-story';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { getTodayMs } from '@/lib/utils/today';
import { getJournalPersonAction, getJournalPersonPageDataAction } from '@/modules/journal/journal.actions';
import type { JournalPerson } from '@/modules/journal/journal.types';
import type { ISbStoryData } from '@storyblok/js';
import { notFound } from 'next/navigation';

type Props = {
	storyPath: string;
	slug: string;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	previewRoutePath: string;
	searchParams: Record<string, string | undefined>;
};

export const StoryblokPreviewPersonPage = async ({
	storyPath,
	slug,
	lang,
	currency,
	previewRoutePath,
	searchParams,
}: Props) => {
	const todayMs = await getTodayMs();

	return await StoryblokPreviewStory<ISbStoryData<JournalPerson>>({
		storyPath,
		component: 'person',
		lang,
		previewRoutePath,
		searchParams,
		loadStory: async (_path, language) => {
			const storyResult = await getJournalPersonAction({
				slug,
				language,
			});

			return storyResult.success ? storyResult.data : null;
		},
		renderStory: async () => {
			const pageResult = await getJournalPersonPageDataAction({ lang, currency, slug });

			if (!pageResult.success) {
				return notFound();
			}

			const pastEvents = await loadPersonPastEvents(pageResult.data.person.uuid, lang, currency);

			return (
				<PersonProfile {...pageResult.data} lang={lang} currency={currency} todayMs={todayMs} pastEvents={pastEvents} />
			);
		},
	});
};
