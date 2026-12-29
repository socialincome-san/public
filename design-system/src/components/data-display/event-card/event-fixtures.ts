import { type EventCardEvent, type EventCardLabels } from './event-details';

export const eventLabels: EventCardLabels = {
	signUp: 'Sign up',
	details: 'Details',
	addToCalendar: 'Add to calendar',
	agenda: 'Agenda (PDF)',
	journalArticle: 'Journal article',
	copyLink: 'Copy event link',
	linkCopied: 'Link copied',
	andYou: 'And you?',
	close: 'Close',
	previousPhoto: 'Previous photo',
	nextPhoto: 'Next photo',
};

const portrait = '/assets/storybook/placeholder-portrait.svg';

const sources = [
	{ src: '/assets/storybook/market-sierra-leone.jpg', alt: 'Market stalls in Sierra Leone' },
	{ src: '/assets/storybook/timeline-recipient.webp', alt: 'A recipient in front of her shop' },
	{ src: '/assets/storybook/timeline-donor.webp', alt: 'A donor at her desk' },
	{ src: '/assets/storybook/timeline-decide.webp', alt: 'A recipient counting her income' },
	{ src: '/assets/storybook/gallery-portrait.jpg', alt: 'Two women carrying goods' },
];

const photos = (count: number) =>
	Array.from({ length: count }, (_, index) => {
		const { src, alt } = sources[index % sources.length];

		return { id: String(index), src, alt, openLabel: `Open photo ${index + 1} of ${count}: ${alt}` };
	});

const team = [
	['Aurélie', 'Schmiedlin'],
	['Marc', 'Werner'],
	['Jessica', 'Freeman'],
	['Julia', 'Bachmann'],
	['Sandro', 'Stübi'],
	['Sandino', 'Scheidegger'],
	['Lea', 'Strohm'],
	['Alexandra', 'Andrist'],
].map(([firstName, lastName]) => ({ firstName, lastName, imageSrc: portrait, href: '#' }));

const guests = [
	['Armand', 'Schmiedlin'],
	['Anne', 'Buzzell'],
	['Jrene', 'Rolli'],
].map(([firstName, lastName]) => ({ firstName, lastName }));

const noLists = {
	tags: [],
	people: [],
	showAllPeopleLabel: '',
	showFewerPeopleLabel: '',
	photos: [],
	showAllPhotosLabel: '',
	showFewerPhotosLabel: '',
};

// The price, the sign-up, the agenda and "5 planning to come" are examples of what an upcoming event can show
export const upcomingEvent: EventCardEvent = {
	...noLists,
	id: 'lake-night',
	slug: 'lake-night',
	title: 'Social Income Lake Night',
	upcoming: true,
	image: { src: '/assets/storybook/market-sierra-leone.jpg', alt: 'Market stalls in Sierra Leone' },
	day: '12',
	month: 'Jun 2027',
	monthLong: 'June 2027',
	place: 'Mythenquai, Zurich',
	summary: '12 June 2027, Zurich',
	time: 'Saturday, 4 pm to midnight',
	entry: 'Open to everyone, CHF 15',
	note: '5 planning to come',
	kind: 'Upcoming event',
	openLabel: 'Upcoming event: Social Income Lake Night, 12 June 2027, show details',
	signUpHref: '#sign-up',
	description:
		'An evening by the lake with everyone who makes Social Income happen. Come for a swim, stay for dinner, bring a friend.',
	facts: [
		{ label: 'When', lines: ['12 June 2027', 'Saturday, 4 pm to midnight'] },
		{ label: 'Where', lines: ['Mythenquai, Zurich'] },
		{ label: 'Entry', lines: ['Open to everyone, CHF 15'] },
	],
	calendarHref: '#calendar',
	agendaHref: '#agenda',
	people: team.slice(0, 5),
	peopleTitle: 'Planning to come',
};

export const pastEvent: EventCardEvent = {
	id: 'writathon',
	slug: 'writathon',
	title: 'Writathon',
	upcoming: false,
	// The cover is the first of the photos, which the strip of the wide card then shows once
	image: { src: '/assets/storybook/market-sierra-leone.jpg', alt: 'Market stalls in Sierra Leone', photoId: '0' },
	day: '9–10',
	month: 'May 2026',
	monthLong: 'May 2026',
	place: 'Progr, Bern',
	summary: '9–10 May 2026, Bern',
	attendance: 'In person',
	tags: [],
	kind: 'Event',
	openLabel: 'Event: Writathon, 9–10 May 2026, show details',
	description:
		'The authors of our journal gathered around one table to write together, throw ideas around and find out how to work as a team.',
	facts: [
		{ label: 'When', lines: ['9–10 May 2026'] },
		{ label: 'Where', lines: ['Progr, Bern'] },
	],
	agendaHref: '#agenda',
	articleHref: '#article',
	people: [...team, ...guests],
	peopleTitle: '11 people took part',
	showAllPeopleLabel: 'Show all 11 people',
	showFewerPeopleLabel: 'Show fewer people',
	photos: photos(10),
	photosTitle: '10 photos',
	showAllPhotosLabel: '',
	showFewerPhotosLabel: '',
};

export const manyPhotosEvent: EventCardEvent = {
	...noLists,
	id: 'volunteer-retreat',
	slug: 'volunteer-retreat',
	title: 'Volunteer Retreat',
	upcoming: false,
	image: { src: '/assets/storybook/gallery-panorama.jpg', alt: 'A wide view of a market' },
	day: '5–10',
	month: 'Sep 2026',
	monthLong: 'September 2026',
	place: 'Zollhaus, Zurich and Alpenhof, Appenzell',
	summary: '5–10 September 2026, Zurich and Appenzell',
	kind: 'Event',
	openLabel: 'Event: Volunteer Retreat, 5–10 September 2026, show details',
	description: 'Six days in Zurich and Appenzell with volunteers from all our circles.',
	facts: [
		{ label: 'When', lines: ['5–10 September 2026'] },
		{ label: 'Where', lines: ['Zollhaus, Zurich and Alpenhof, Appenzell'] },
	],
	photos: photos(24),
	photosTitle: '24 photos',
	showAllPhotosLabel: 'Show all 24 photos',
	showFewerPhotosLabel: 'Show fewer photos',
};

export const hangoutEvent: EventCardEvent = {
	...noLists,
	id: 'spooky-quiz',
	slug: 'spooky-quiz',
	title: 'Spooky Quiz',
	upcoming: false,
	image: { src: '/assets/storybook/gallery-portrait.jpg', alt: 'Two women carrying goods' },
	day: '30',
	month: 'Oct 2026',
	monthLong: 'October 2026',
	place: "Cooper's Pub, Zurich and online",
	summary: '30 October 2026, Zurich and online',
	attendance: 'Hybrid',
	tags: [{ label: 'Hangout', hint: 'An informal meetup run by our team members' }],
	kind: 'Event',
	openLabel: 'Event: Spooky Quiz, 30 October 2026, show details',
	facts: [
		{ label: 'When', lines: ['30 October 2026'] },
		{ label: 'Where', lines: ["Cooper's Pub, Zurich and online", 'Switzerland'] },
		{ label: 'Winners', lines: [], people: team.slice(1, 3) },
	],
	people: [team[0], { ...team[1], winner: true }, { ...team[2], winner: true }],
	peopleTitle: '3 people took part',
};

// No photo, no people, no place: every optional part is missing
export const bareEvent: EventCardEvent = {
	...noLists,
	id: 'film',
	title: 'Film Night at Zurich Film Festival',
	upcoming: false,
	day: '29',
	month: 'Sep 2026',
	monthLong: 'September 2026',
	summary: '29 September 2026',
	kind: 'Event',
	openLabel: 'Event: Film Night at Zurich Film Festival, 29 September 2026, show details',
	facts: [{ label: 'When', lines: ['29 September 2026'] }],
};

export const onlineEvent: EventCardEvent = {
	...noLists,
	id: 'party',
	title: 'Year-End Community Celebration',
	upcoming: false,
	day: '5',
	month: 'Dec 2026',
	monthLong: 'December 2026',
	place: 'Zollhaus / Amboss Rampe, Zurich and online',
	shortPlace: 'Zollhaus / Amboss Rampe, Zurich',
	summary: '5 December 2026, Zurich and online',
	note: 'In person and online',
	kind: 'Event',
	openLabel: 'Event: Year-End Community Celebration, 5 December 2026, show details',
	facts: [
		{ label: 'When', lines: ['5 December 2026'] },
		{ label: 'Where', lines: ['Zollhaus / Amboss Rampe, Zurich and online'] },
	],
};

export const pastEvents = [onlineEvent, hangoutEvent, bareEvent, manyPhotosEvent, pastEvent];
