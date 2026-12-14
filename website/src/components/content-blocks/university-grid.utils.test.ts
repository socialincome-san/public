import {
	filterUniversities,
	sortUniversities,
	sortUniversityVolunteers,
	type UniversityGridItem,
} from './university-grid.utils';

const volunteers = (count: number) =>
	Array.from({ length: count }, (_, index) => ({ name: `Volunteer ${index}`, href: `/person/${index}`, isActive: true }));

const createUniversity = (
	university: Partial<UniversityGridItem> & Pick<UniversityGridItem, 'name'>,
): UniversityGridItem => ({
	id: university.name,
	shortName: '',
	city: '',
	volunteers: volunteers(1),
	...university,
});

const eth = createUniversity({
	name: 'Swiss Federal Institute of Technology',
	shortName: 'ETH',
	city: 'Zurich',
	country: { code: 'CH', name: 'Switzerland' },
	volunteers: volunteers(4),
});
const legon = createUniversity({
	name: 'University of Ghana',
	city: 'Accra',
	country: { code: 'GH', name: 'Ghana' },
	volunteers: volunteers(4),
});
const basel = createUniversity({
	name: 'University of Basel',
	city: 'Basel',
	country: { code: 'CH', name: 'Switzerland' },
	volunteers: volunteers(7),
});
const universities = [legon, eth, basel];

describe('filterUniversities', () => {
	it('keeps every university without a filter', () => {
		expect(filterUniversities(universities, { searchQuery: '' })).toEqual(universities);
	});

	it('filters by country', () => {
		expect(filterUniversities(universities, { countryCode: 'CH', searchQuery: '' })).toEqual([eth, basel]);
	});

	it('finds a university by its short name, city or country, whatever the case', () => {
		expect(filterUniversities(universities, { searchQuery: 'eth' })).toEqual([eth]);
		expect(filterUniversities(universities, { searchQuery: 'ACCRA' })).toEqual([legon]);
		expect(filterUniversities(universities, { searchQuery: 'switzerland' })).toEqual([eth, basel]);
	});

	it('finds accented names typed without accents', () => {
		const geneva = createUniversity({ name: 'Université de Genève', city: 'Genève' });

		expect(filterUniversities([geneva, basel], { searchQuery: 'universite geneve' })).toEqual([geneva]);
	});

	it('requires every search term and combines the search with the country', () => {
		expect(filterUniversities(universities, { searchQuery: 'university basel' })).toEqual([basel]);
		expect(filterUniversities(universities, { countryCode: 'GH', searchQuery: 'basel' })).toEqual([]);
	});
});

describe('sortUniversities', () => {
	it('sorts by name', () => {
		expect(sortUniversities(universities, 'name', 'en')).toEqual([eth, basel, legon]);
	});

	it('sorts by volunteers, most first, and by name among equals', () => {
		expect(sortUniversities(universities, 'volunteers', 'en')).toEqual([basel, eth, legon]);
	});
});

describe('sortUniversityVolunteers', () => {
	const volunteer = (name: string, isActive: boolean, imageSrc?: string) => ({ name, isActive, imageSrc, href: `/${name}` });

	it('puts active volunteers first, even without a portrait, then portraits, then names', () => {
		const sorted = sortUniversityVolunteers(
			[
				volunteer('Former with portrait', false, 'a.jpg'),
				volunteer('Zoe active', true),
				volunteer('Former', false),
				volunteer('Active with portrait', true, 'b.jpg'),
				volunteer('Ada active', true),
			],
			'en',
		);

		expect(sorted.map(({ name }) => name)).toEqual([
			'Active with portrait',
			'Ada active',
			'Zoe active',
			'Former with portrait',
			'Former',
		]);
	});
});
