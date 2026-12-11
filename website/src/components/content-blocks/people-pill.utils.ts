import type { Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { createWebsitePersonLink, getPersonAvatarSrc, type PersonCircle } from '@/lib/storyblok/storyblok-utils';
import { slugify } from '@/lib/utils/string-utils';
import type { ISbStoryData } from '@storyblok/js';

export const getPersonPillProps = (person: ISbStoryData<Person>, lang: WebsiteLanguage, currency: WebsiteCurrency) => {
	const avatarSrc = getPersonAvatarSrc(person);
	const { firstName, lastName, fullName } = person.content;

	return {
		firstName: firstName || fullName,
		// The full name already ends with the last name
		lastName: firstName ? lastName : undefined,
		image: avatarSrc ? { src: avatarSrc, alt: '' } : null,
		href: createWebsitePersonLink(person.slug, lang, currency),
	};
};

// The circle a pill names, and in how many more the person is active
export const pickPillCircle = (circles: PersonCircle[], pageCircleSlug?: string) => {
	const activeCircles = circles.filter((circle) => circle.status === 'active');
	// Memberships have no start date, so the first joined circle is the first one listed on the person
	const circle = activeCircles.find(({ code }) => slugify(code) === pageCircleSlug) ?? activeCircles[0];

	return circle ? { label: circle.label, moreCount: activeCircles.length - 1 } : null;
};
