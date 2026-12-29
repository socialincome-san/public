import type { CountryCode } from '@/generated/prisma/enums';
import type { Country } from '@/generated/storyblok/types/109655/storyblok-components';
import french from '@/lib/i18n/locales/fr/countries.json';
import { assetFixture, createStoryFixture } from '@/lib/storyblok/story-fixture';
import { getCountryByIsoCodeAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { resolveProgramCountry } from './resolve-country-name';

jest.mock('next-intl/server', () => ({
	getTranslations: jest.fn(() => Promise.resolve((code: CountryCode) => french[code])),
}));

jest.mock('@/modules/storyblok-content/storyblok-content.actions', () => ({ getCountryByIsoCodeAction: jest.fn() }));

const story = createStoryFixture<Country>({
	uuid: 'liberia',
	slug: 'liberia',
	full_slug: 'countries/liberia',
	content: {
		component: 'Country',
		_uid: 'liberia',
		title: 'Liberia',
		isoCode: 'LR',
		description: { type: 'doc', content: [] },
		heroImage: assetFixture,
	},
});

test('translates the name even when the Storyblok title is not translated', async () => {
	jest.mocked(getCountryByIsoCodeAction).mockResolvedValue({ success: true, data: story });

	expect(await resolveProgramCountry('LR', 'fr', 'CHF')).toMatchObject({
		name: 'Libéria',
		href: '/fr/chf/countries/liberia',
	});
});

test('translates the name when the country has no Storyblok page', async () => {
	jest.mocked(getCountryByIsoCodeAction).mockResolvedValue({ success: false, error: 'Not found' });

	expect(await resolveProgramCountry('LR', 'fr', 'CHF')).toEqual({ isoCode: 'LR', name: 'Libéria' });
});
