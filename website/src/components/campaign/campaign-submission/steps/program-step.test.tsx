import { buildCampaignSubmissionLabels } from '@/components/campaign/build-campaign-submission-labels';
import type { CountryCode } from '@/generated/prisma/enums';
import { loadMessages } from '@/lib/i18n/messages';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import type { PublicSubmissionProgramOption } from '@/modules/programs/program.types';
import { Form } from '@socialincome/design-system/forms/form/form';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { useForm } from 'react-hook-form';
import type { CampaignSubmissionFormValues } from '../types';
import { ProgramStep } from './program-step';

const program = (countryIsoCode: CountryCode): PublicSubmissionProgramOption => ({
	id: countryIsoCode,
	name: `Program ${countryIsoCode}`,
	slug: countryIsoCode,
	countryId: countryIsoCode,
	countryIsoCode,
	recipientsCount: 1,
	description: null,
	imageUrl: null,
	tags: [],
});

const programs = (['CI', 'EG', 'KE', 'TD', 'ZA'] as const).map(program);

const Step = () => {
	const form = useForm<CampaignSubmissionFormValues>();
	const labels = buildCampaignSubmissionLabels(useTranslations('website-common'));

	return (
		<Form {...form}>
			<ProgramStep form={form} labels={labels} programs={programs} programsLoading={false} programsError={null} />
		</Form>
	);
};

const shownCountries = async (language: WebsiteLanguage) => {
	const markup = renderToStaticMarkup(
		<NextIntlClientProvider locale={language} messages={await loadMessages(language)} timeZone="UTC">
			<Step />
		</NextIntlClientProvider>,
	);

	return Array.from(markup.matchAll(/<span>([^<]+) \(1\)<\/span>/g), ([, name]) => name?.replace('&#x27;', "'"));
};

it.each([
	['en', ['Chad', 'Egypt', 'Ivory Coast', 'Kenya', 'South Africa']],
	['de', ['Ägypten', 'Elfenbeinküste', 'Kenia', 'Südafrika', 'Tschad']],
	['fr', ['Afrique du Sud', "Côte-d'Ivoire", 'Égypte', 'Kenya', 'Tchad']],
	['it', ['Ciad', "Costa d'Avorio", 'Egitto', 'Kenya', 'Sudafrica']],
] as const)('offers the %s country names in alphabetical order', async (language, expected) => {
	expect(await shownCountries(language)).toEqual(expected);
});
