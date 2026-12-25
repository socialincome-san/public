import { getSearchQuery } from '@/components/filters/filter-query';
import type { CountryCode } from '@/generated/prisma/enums';
import german from '@/lib/i18n/locales/de/countries.json';
import english from '@/lib/i18n/locales/en/countries.json';
import french from '@/lib/i18n/locales/fr/countries.json';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import type { LocalPartnerStory } from './local-partner.types';
import {
	getCountryFilterOptions,
	getCountryQuery,
	localPartnerMatchesCountryQuery,
	localPartnerMatchesSearchQuery,
} from './local-partners-overview.server';

const tEnglish = (code: CountryCode) => english[code];
const tGerman = (code: CountryCode) => german[code];
const tFrench = (code: CountryCode) => french[code];

type CreateLocalPartnerInput = {
	slug: string;
	title: string;
	description: string;
	countryIsoCode?: string;
};

const createLocalPartner = ({ slug, title, description, countryIsoCode }: CreateLocalPartnerInput): LocalPartnerStory =>
	createStoryFixture({
		uuid: slug,
		slug,
		full_slug: `pages/local-partners/${slug}`,
		content: {
			component: 'Local Partner',
			_uid: slug,
			heroImage: assetFixture,
			title,
			countryIsoCode,
			description: {
				type: 'doc',
				content: [{ type: 'text', text: description }],
			},
		},
	});

const localPartners = [
	createLocalPartner({
		slug: 'the-ark-foundation',
		title: 'The Ark Foundation',
		description: 'Community support in Freetown',
		countryIsoCode: 'SL',
	}),
	createLocalPartner({
		slug: 'aurora-foundation',
		title: 'Aurora Foundation',
		description: 'Livelihood programs',
		countryIsoCode: 'GH',
	}),
];

describe('local partners overview server helpers', () => {
	it('reads search and country query params', () => {
		expect(getSearchQuery({ search: ' ark ' })).toBe('ark');
		expect(getCountryQuery({ country: ['sl', 'GH'] })).toBe('SL');
	});

	it('derives country options from partner stories', () => {
		expect(getCountryFilterOptions(localPartners, tEnglish, 'en').map((option) => option.value)).toEqual(['GH', 'SL']);
	});

	it('labels and sorts country options by the translated name', () => {
		const partners = ['CH', 'AT', 'SL', 'ci'].map((countryIsoCode) =>
			createLocalPartner({ slug: countryIsoCode, title: countryIsoCode, description: '', countryIsoCode }),
		);

		expect(getCountryFilterOptions(partners, tGerman, 'de').map((option) => option.label)).toEqual([
			'Elfenbeinküste',
			'Österreich',
			'Schweiz',
			'Sierra Leone',
		]);
	});

	it.each(['Liberia', 'Libéria', 'libéria'])('finds a partner in Liberia with %j in every language', (searchQuery) => {
		const partner = createLocalPartner({ slug: 'partner', title: 'Partner', description: '', countryIsoCode: 'LR' });

		[tEnglish, tGerman, tFrench].forEach((tCountries) => {
			expect(localPartnerMatchesSearchQuery(partner, searchQuery, tCountries)).toBe(true);
		});
	});

	it('searches both the translated and the English country name', () => {
		const partner = createLocalPartner({ slug: 'partner', title: 'Partner', description: '', countryIsoCode: 'CH' });

		expect(localPartnerMatchesSearchQuery(partner, 'Schweiz', tGerman)).toBe(true);
		expect(localPartnerMatchesSearchQuery(partner, 'Switzerland', tGerman)).toBe(true);
		expect(localPartnerMatchesSearchQuery(partner, 'Suisse', tGerman)).toBe(false);
	});

	it('filters partners by country', () => {
		const sierraLeonePartners = localPartners.filter((localPartner) => localPartnerMatchesCountryQuery(localPartner, 'SL'));

		expect(sierraLeonePartners.map((localPartner) => localPartner.slug)).toEqual(['the-ark-foundation']);
	});

	it('searches partner title, slug, description, country name, and ISO code', () => {
		expect(
			localPartners
				.filter((localPartner) => localPartnerMatchesSearchQuery(localPartner, 'sierra leone', tEnglish))
				.map((localPartner) => localPartner.slug),
		).toEqual(['the-ark-foundation']);
		expect(
			localPartners
				.filter((localPartner) => localPartnerMatchesSearchQuery(localPartner, 'GH', tEnglish))
				.map((localPartner) => localPartner.slug),
		).toEqual(['aurora-foundation']);
		expect(
			localPartners
				.filter((localPartner) => localPartnerMatchesSearchQuery(localPartner, 'ark freetown', tEnglish))
				.map((localPartner) => localPartner.slug),
		).toEqual(['the-ark-foundation']);
	});
});
