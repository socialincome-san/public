import type { Person, VolunteerOpportunity } from '@/generated/storyblok/types/109655/storyblok-components';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import {
	getOpenVolunteerOpportunities,
	getVolunteerOpeningFilter,
	getVolunteerOpportunityHours,
	getVolunteerOpportunitySummary,
	getVolunteerOpportunityTitle,
	isVolunteerOpportunityOpen,
	type VolunteerOpportunityStory,
} from './volunteer-opportunity.utils';

const opportunity = (content: Partial<VolunteerOpportunity>): VolunteerOpportunity => ({
	_uid: 'uid',
	component: 'volunteerOpportunity',
	title: 'Frontend Engineer',
	circle: 'Technology',
	...content,
});

const resolvedPerson = createStoryFixture<Person>({
	uuid: 'person-2',
	content: {
		firstName: 'Ada',
		lastName: 'Lovelace',
		fullName: 'Ada Lovelace',
		avatar: assetFixture,
		component: 'person',
		_uid: 'person-2',
	},
});

const story = (slug: string, content: Partial<VolunteerOpportunity>): VolunteerOpportunityStory =>
	createStoryFixture({ slug, content: opportunity(content) });

describe('volunteer opportunity', () => {
	const today = Date.parse('2026-12-10T12:00:00+01:00');

	test('is open from its first to its last posting day', () => {
		const isOpen = (content: Partial<VolunteerOpportunity>) => isVolunteerOpportunityOpen(opportunity(content), today);

		expect(isOpen({ postingStart: '2026-12-01 00:00', postingEnd: '2026-12-10 00:00' })).toBe(true);
		expect(isOpen({ postingStart: '2026-12-11 00:00' })).toBe(false);
		expect(isOpen({ postingEnd: '2026-12-09 00:00' })).toBe(false);
		expect(isOpen({})).toBe(true);
	});

	test('falls back to the story name while the title is empty', () => {
		expect(getVolunteerOpportunityTitle({ content: opportunity({}), name: 'frontend-engineer' })).toBe('Frontend Engineer');
		expect(getVolunteerOpportunityTitle({ content: opportunity({ title: ' ' }), name: 'New opening' })).toBe('New opening');
	});

	test('summarizes with the first paragraph that has text, not a heading before it', () => {
		const text: VolunteerOpportunity['text'] = {
			type: 'doc',
			content: [
				{ type: 'paragraph' },
				{ type: 'heading', attrs: { level: 3, textAlign: null }, content: [{ type: 'text', text: 'The role' }] },
				{
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'Build the ' },
						{ type: 'text', text: 'platform', marks: [{ type: 'bold' }] },
						{ type: 'text', text: '.' },
					],
				},
				{ type: 'paragraph', content: [{ type: 'text', text: 'More details.' }] },
			],
		};

		expect(getVolunteerOpportunitySummary(opportunity({ text }))).toBe('Build the platform.');
		expect(getVolunteerOpportunitySummary(opportunity({}))).toBe('');
	});

	test('shows hours only for a range of hours', () => {
		expect(getVolunteerOpportunityHours(opportunity({ timeCommitment: '4-8' }))).toBe('4-8');
		expect(getVolunteerOpportunityHours(opportunity({ timeCommitment: '16+' }))).toBe('16+');
		expect(getVolunteerOpportunityHours(opportunity({ timeCommitment: 'On a break' }))).toBeUndefined();
		expect(getVolunteerOpportunityHours(opportunity({}))).toBeUndefined();
	});

	describe('listed openings', () => {
		const stories = [
			story('editor', { circle: 'Communication', onboardingCircle: 'Community', directColleague: 'person-1' }),
			story('engineer', { circle: 'Technology', directColleague: resolvedPerson }),
			story('field-officer', { circle: 'Operation', countryOffice: 'sl', contactPerson: 'person-1' }),
			story('closed', { circle: 'Communication', countryOffice: 'sl', postingEnd: '2026-12-09 00:00' }),
			story('upcoming', { circle: 'Communication', directColleague: 'person-1', postingStart: '2026-12-11 00:00' }),
			story('unassigned', { circle: '', directColleague: '' }),
		];
		const slugs = (filter?: Parameters<typeof getOpenVolunteerOpportunities>[2]) =>
			getOpenVolunteerOpportunities(stories, today, filter).map(({ slug }) => slug);

		test('lists every open role without a filter', () => {
			expect(slugs()).toEqual(['editor', 'engineer', 'field-officer', 'unassigned']);
		});

		test('lists the roles of the circle the volunteer joins, not of the circle that does the onboarding', () => {
			expect(slugs({ by: 'circle', circle: 'Communication' })).toEqual(['editor']);
			expect(slugs({ by: 'circle', circle: 'Community' })).toEqual([]);
		});

		test('lists the roles of a direct colleague, whether the relation is resolved or a uuid', () => {
			expect(slugs({ by: 'person', personUuid: 'person-1' })).toEqual(['editor']);
			expect(slugs({ by: 'person', personUuid: 'person-2' })).toEqual(['engineer']);
		});

		test('lists the open roles of a country office', () => {
			expect(slugs({ by: 'countryOffice', isoCode: 'sl' })).toEqual(['field-officer']);
			expect(slugs({ by: 'countryOffice', isoCode: 'lr' })).toEqual([]);
		});

		test('lists nothing while the choice is empty', () => {
			expect(slugs({ by: 'circle', circle: '' })).toEqual([]);
			expect(slugs({ by: 'person', personUuid: '' })).toEqual([]);
			expect(slugs({ by: 'countryOffice', isoCode: '' })).toEqual([]);
		});
	});

	test('reads only the field of the chosen kind from the block', () => {
		const fields = { filterCircle: 'Finance', filterPerson: 'person-1', filterCountryOffice: 'sl' };

		expect(getVolunteerOpeningFilter({ ...fields, filterBy: '' })).toBeUndefined();
		expect(getVolunteerOpeningFilter(fields)).toBeUndefined();
		expect(getVolunteerOpeningFilter({ ...fields, filterBy: 'circle' })).toEqual({ by: 'circle', circle: 'Finance' });
		expect(getVolunteerOpeningFilter({ ...fields, filterBy: 'person' })).toEqual({ by: 'person', personUuid: 'person-1' });
		expect(getVolunteerOpeningFilter({ ...fields, filterBy: 'countryOffice' })).toEqual({
			by: 'countryOffice',
			isoCode: 'sl',
		});
		expect(getVolunteerOpeningFilter({ filterBy: 'person', filterPerson: resolvedPerson })).toEqual({
			by: 'person',
			personUuid: 'person-2',
		});
		expect(getVolunteerOpeningFilter({ filterBy: 'person' })).toEqual({ by: 'person', personUuid: '' });
	});
});
