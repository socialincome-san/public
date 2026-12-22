import { blockMargins } from '@/components/content-blocks/block-margins';
import { ContributorsList, type ContributorProfile, type MaxRows } from '@/components/open-source/contributors-list';
import { OpenSourceUnavailableMessage } from '@/components/open-source/unavailable-message';
import type { OpenSourceContributors } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { createWebsitePersonLink } from '@/lib/storyblok/storyblok-utils';
import { toCountryCode } from '@/lib/types/country';
import { getOpenSourceContributorsAction } from '@/modules/github/github.actions';
import { getAllPersonsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

const MAX_ROWS: MaxRows[] = [1, 2, 3, 4];
// From this many commits on, a developer can ask for a volunteer profile page
const PROFILE_MIN_COMMITS = 30;
const PROFILE_REQUEST_HREF = 'mailto:technology@socialincome.org';

type Props = {
	blok: OpenSourceContributors;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

export const OpenSourceContributorsBlock = async ({ blok, lang, currency }: Props) => {
	const [contributorsResult, personsResult, t, tCountries] = await Promise.all([
		getOpenSourceContributorsAction(),
		getAllPersonsAction(lang),
		getTranslations('website-open-source'),
		getTranslations('countries'),
	]);

	const contributors = contributorsResult.success ? contributorsResult.data : [];
	// Keyed by the GitHub name in lower case, as GitHub ignores the case of a name
	const profiles = Object.fromEntries(
		(personsResult.success ? personsResult.data : []).flatMap((person): [string, ContributorProfile][] => {
			const { githubName, fullName, country } = person.content;
			const key = githubName?.trim().toLowerCase();
			const countryCode = toCountryCode(country === undefined ? undefined : String(country));

			return key
				? [
						[
							key,
							{
								href: createWebsitePersonLink(person.slug, lang, currency),
								name: fullName,
								country: countryCode ? { code: countryCode, name: tCountries(countryCode) } : undefined,
							},
						],
					]
				: [];
		}),
	);
	const maxRows = MAX_ROWS.find((rows) => String(rows) === blok.maxRows) ?? 4;

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{!contributorsResult.success ? <OpenSourceUnavailableMessage message={t('error.unavailable')} /> : null}

			<ContributorsList
				contributors={contributors}
				profiles={profiles}
				maxRows={maxRows}
				profileMinCommits={PROFILE_MIN_COMMITS}
				profileNote={t.rich('contributors.profileNote', {
					count: PROFILE_MIN_COMMITS,
					link: (chunks) => <a href={PROFILE_REQUEST_HREF}>{chunks}</a>,
				})}
				statsButtonLabel={t('contributors.statsButton')}
				statsTitle={t('contributors.statsTitle')}
				statsCountLabel={t('contributors.statsCount', { count: contributors.length })}
				statsDescription={t('contributors.statsDescription', { count: contributors.length })}
				closeLabel={t('contributors.statsClose')}
				topThreeLabel={t('contributors.statsTopThree')}
				podiumLabels={[t('contributors.podiumFirst'), t('contributors.podiumSecond'), t('contributors.podiumThird')]}
				githubLabel={t('contributors.githubLink')}
				profileLabel={t('contributors.profileLink')}
				startTitle={t('contributors.startTitle')}
				startLabel={t('contributors.startLink')}
				readmeLabel={t('contributors.readmeLink')}
				commitSingularLabel={t('contributors.commitSingular')}
				commitPluralLabel={t('contributors.commitPlural')}
			/>
		</BlockWrapper>
	);
};
