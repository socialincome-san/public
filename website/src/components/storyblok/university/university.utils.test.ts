import type { University } from '@/generated/storyblok/types/109655/storyblok-components';
import { createStoryFixture } from '@/lib/storyblok/story-fixture';
import {
	getUniversityCoordinates,
	getUniversityNeighbors,
	getUniversityNobelPrizes,
	hasUniversityPage,
	splitUniversityDescription,
} from './university.utils';

const university = (uuid: string, name: string, content: Partial<University> = {}) =>
	createStoryFixture<University>({ uuid, slug: uuid, content: { component: 'university', _uid: uuid, name, ...content } });

describe('university.utils', () => {
	it('gives a university a page once it has a description', () => {
		expect(hasUniversityPage(university('a', 'A', { description: 'About A' }))).toBe(true);
		expect(hasUniversityPage(university('a', 'A', { description: '  ' }))).toBe(false);
		expect(hasUniversityPage(university('a', 'A'))).toBe(false);
	});

	it('reads coordinates only when both are set', () => {
		expect(getUniversityCoordinates(university('a', 'A', { latitude: '47.3769', longitude: '8.5417' }).content)).toEqual({
			latitude: 47.3769,
			longitude: 8.5417,
		});
		expect(getUniversityCoordinates(university('a', 'A', { latitude: '47.3769', longitude: '' }).content)).toBeUndefined();
	});

	it('counts no Nobel Prizes when the field is empty or zero', () => {
		expect(getUniversityNobelPrizes(university('a', 'A', { nobelPrizes: '22' }).content)).toBe(22);
		expect(getUniversityNobelPrizes(university('a', 'A', { nobelPrizes: '0' }).content)).toBeUndefined();
		expect(getUniversityNobelPrizes(university('a', 'A', { nobelPrizes: '' }).content)).toBeUndefined();
	});

	it('leads with the first sentence and keeps the rest for the body', () => {
		expect(splitUniversityDescription('Founded in 1833. Largest in the country. Close to ETH.', 'en')).toEqual({
			lead: 'Founded in 1833.',
			body: 'Largest in the country. Close to ETH.',
		});
		expect(splitUniversityDescription('Only one sentence.', 'en')).toEqual({ lead: 'Only one sentence.', body: '' });
	});

	it('steps through universities alphabetically and wraps around', () => {
		const universities = [
			university('z', 'University of Zurich'),
			university('e', 'ETH Zurich'),
			university('o', 'University of Oxford'),
		];

		expect(getUniversityNeighbors(universities, 'e', 'en')).toMatchObject({
			previous: { uuid: 'z' },
			next: { uuid: 'o' },
		});
		expect(getUniversityNeighbors([university('e', 'ETH Zurich')], 'e', 'en')).toBeNull();
	});
});
