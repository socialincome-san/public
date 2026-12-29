import type { Person } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsitePersonLink,
	formatStoryblokUrlDirect,
	type PersonCircle,
	type PersonProject,
} from '@/lib/storyblok/storyblok-utils';
import { slugify } from '@/lib/utils/string-utils';
import type { ISbStoryData } from '@storyblok/js';

// The circle is 44 px wide; three times that for the sharpest phone screens
const AVATAR_PIXELS = 132;

export const getPersonPillProps = (person: ISbStoryData<Person>, lang: WebsiteLanguage, currency: WebsiteCurrency) => {
	const { firstName, lastName, fullName, avatar } = person.content;
	// The pill shows a plain `<img>`, which would load the original file from an address without a size
	const avatarSrc = avatar?.filename
		? formatStoryblokUrlDirect(avatar.filename, AVATAR_PIXELS, AVATAR_PIXELS, avatar.focus)
		: undefined;

	return {
		firstName: firstName || fullName,
		// The full name already ends with the last name
		lastName: firstName ? lastName : undefined,
		image: avatarSrc ? { src: avatarSrc, alt: '' } : null,
		href: createWebsitePersonLink(person.slug, lang, currency),
	};
};

// The circle a pill names, and in how many more the person is active; someone in no circle shows their project
export const pickPillCircle = (circles: PersonCircle[], pageCircleSlug?: string, projects: PersonProject[] = []) => {
	const activeCircles = circles.filter((circle) => circle.status === 'active');
	// Memberships have no start date, so the first joined circle is the first one listed on the person
	const circle = activeCircles.find(({ code }) => slugify(code) === pageCircleSlug) ?? activeCircles[0];
	if (circle) {
		return { kind: 'circle' as const, label: circle.label, moreCount: activeCircles.length - 1 };
	}

	return projects[0] ? { kind: 'project' as const, label: projects[0].label, moreCount: projects.length - 1 } : null;
};
