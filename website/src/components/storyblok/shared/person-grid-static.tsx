'use client';

import { PersonCardGrid } from '@/components/storyblok/shared/person-card-grid';
import { PersonCarousel } from '@/components/storyblok/shared/person-carousel';
import type { Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import type { ISbStoryData } from '@storyblok/js';
import { useSyncExternalStore } from 'react';

type PersonStory = ISbStoryData<Person>;

type Props = {
	persons: PersonStory[];
	// Shows the persons in a new random order on every page load.
	shuffle: boolean;
	limit?: number;
	displayAsCarousel: boolean;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
	smallCards: boolean;
	linkToPersonPage: boolean;
	volunteerDurationUntil?: number;
	roleLabels?: Record<string, string>;
};

const shuffledByPersons = new WeakMap<PersonStory[], PersonStory[]>();

const getShuffled = (persons: PersonStory[]) => {
	const cached = shuffledByPersons.get(persons);
	if (cached) {
		return cached;
	}

	const shuffled = [...persons];
	for (let index = shuffled.length - 1; index > 0; index--) {
		const swapIndex = Math.floor(Math.random() * (index + 1));
		[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
	}
	shuffledByPersons.set(persons, shuffled);

	return shuffled;
};

// The order never changes after the first shuffle, so there is nothing to subscribe to.
const subscribe = () => () => undefined;

export const PersonGridStatic = ({
	persons,
	shuffle,
	limit,
	displayAsCarousel,
	lang,
	currency,
	smallCards,
	linkToPersonPage,
	volunteerDurationUntil,
	roleLabels,
}: Props) => {
	// Pages are prerendered and cached, so the shuffle has to run in the browser: the server snapshot keeps
	// the stored order for the HTML and hydration, then React re-renders with the shuffled one.
	const orderedPersons = useSyncExternalStore(
		subscribe,
		() => (shuffle ? getShuffled(persons) : persons),
		() => persons,
	);
	const visiblePersons = orderedPersons.slice(0, limit);

	return displayAsCarousel ? (
		<PersonCarousel
			persons={visiblePersons}
			personLink={linkToPersonPage ? { lang, currency } : undefined}
			size={smallCards ? 'compact' : 'default'}
			roleLabels={roleLabels}
			volunteerDurationUntil={volunteerDurationUntil}
		/>
	) : (
		<PersonCardGrid
			persons={visiblePersons}
			lang={lang}
			currency={currency}
			smallCards={smallCards}
			linkToPersonPage={linkToPersonPage}
			volunteerDurationUntil={volunteerDurationUntil}
			roleLabels={roleLabels}
		/>
	);
};
