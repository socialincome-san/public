import type { VolunteerOpportunity } from '@/generated/storyblok/types/109655/storyblok-components';
import {
	getVolunteerOpportunityHours,
	getVolunteerOpportunitySummary,
	getVolunteerOpportunityTitle,
	isVolunteerOpportunityOpen,
} from './volunteer-opportunity.utils';

const opportunity = (content: Partial<VolunteerOpportunity>): VolunteerOpportunity => ({
	_uid: 'uid',
	component: 'volunteerOpportunity',
	title: 'Frontend Engineer',
	...content,
});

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
});
