import type { Person } from '@/generated/storyblok/types/109655/storyblok-components';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { PersonCircle } from '@/lib/storyblok/storyblok-utils';
import { getPersonPillProps, pickPillCircle } from './people-pill.utils';

const circle = (code: string, status: PersonCircle['status'] = 'active'): PersonCircle => ({
	code,
	label: `${code} Circle`,
	status,
});

describe('pickPillCircle', () => {
	const circles = [circle('Technology'), circle('Operation'), circle('Finance'), circle('Communication', 'interested')];

	it('names the first active circle and counts the other active ones', () => {
		expect(pickPillCircle(circles)).toEqual({ kind: 'circle', label: 'Technology Circle', moreCount: 2 });
	});

	it('names the circle of the page it is shown on', () => {
		expect(pickPillCircle(circles, 'operation')).toEqual({ kind: 'circle', label: 'Operation Circle', moreCount: 2 });
	});

	it('falls back to the first circle on the page of a circle the person is not active in', () => {
		expect(pickPillCircle(circles, 'communication')).toEqual({ kind: 'circle', label: 'Technology Circle', moreCount: 2 });
	});

	it('counts nothing more for a single circle', () => {
		expect(pickPillCircle([circle('Finance')])).toEqual({ kind: 'circle', label: 'Finance Circle', moreCount: 0 });
	});

	it('returns null without an active circle', () => {
		expect(pickPillCircle([circle('Communication', 'interested')])).toBeNull();
	});

	it('names the first project of someone in no circle and counts the other projects', () => {
		const projects = [
			{ code: 'legal', label: 'Legal' },
			{ code: 'impact-measurement', label: 'Impact Measurement' },
		];

		expect(pickPillCircle([circle('Communication', 'interested')], undefined, projects)).toEqual({
			kind: 'project',
			label: 'Legal',
			moreCount: 1,
		});
	});

	it('prefers an active circle over a project', () => {
		expect(pickPillCircle([circle('Finance')], undefined, [{ code: 'legal', label: 'Legal' }])).toEqual({
			kind: 'circle',
			label: 'Finance Circle',
			moreCount: 0,
		});
	});
});

describe('getPersonPillProps', () => {
	const person = (avatar: Person['avatar']) =>
		createStoryFixture<Person>({
			slug: 'marc-werner',
			content: { firstName: 'Marc', lastName: 'Werner', fullName: 'Marc Werner', avatar, component: 'person', _uid: 'uid' },
		});
	const filename = 'https://a.storyblok.com/f/109655/5304x5304/a/marc.jpg';

	it('asks the image service for a portrait in the size of the circle, not for the original', () => {
		expect(getPersonPillProps(person({ ...assetFixture, filename }), 'en', 'CHF').image).toEqual({
			src: `${filename}/m/132x132/smart`,
			alt: '',
		});
		expect(getPersonPillProps(person({ ...assetFixture, filename, focus: '100x120:300x320' }), 'en', 'CHF').image?.src).toBe(
			`${filename}/m/132x132/filters:focal(100x120:300x320)`,
		);
	});

	it('has no image without a portrait', () => {
		expect(getPersonPillProps(person(assetFixture), 'en', 'CHF').image).toBeNull();
	});
});
