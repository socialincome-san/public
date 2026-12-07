import { IssuesList } from '@/components/open-source/issues-list';
import { OpenSourceUnavailableMessage } from '@/components/open-source/unavailable-message';
import type { OpenSourceIssues } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import {
	createWebsiteCirclePath,
	getPersonAvatarSrc,
	getPersonCircles,
	getPersonDisplayName,
} from '@/lib/storyblok/storyblok-utils';
import { slugify } from '@/lib/utils/string-utils';
import { getOpenSourceIssuesAction } from '@/modules/github/github.actions';
import { EMPTY_GITHUB_OPEN_SOURCE_ISSUES_DATA } from '@/modules/github/github.types';
import { getAllPersonsAction } from '@/modules/storyblok-content/storyblok-content.actions';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

type Props = {
	blok: OpenSourceIssues;
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

// The circle whose members review pull requests
const REVIEW_TEAM_CIRCLE = 'technology';
const MAX_REVIEW_TEAM_AVATARS = 3;

export const OpenSourceIssuesBlock = async ({ blok, lang, currency }: Props) => {
	const [issuesResult, personsResult, t] = await Promise.all([
		getOpenSourceIssuesAction(),
		getAllPersonsAction(lang),
		getTranslations('website-open-source'),
	]);
	const issuesData = issuesResult.success ? issuesResult.data : EMPTY_GITHUB_OPEN_SOURCE_ISSUES_DATA;
	const reviewTeamPeople = (personsResult.success ? personsResult.data : [])
		.filter(
			(person) =>
				// Former volunteers keep their circles on their profile
				person.content.volunteerStatus === 'active' &&
				getPersonCircles(person.content).some(
					(circle) => circle.status === 'active' && slugify(circle.code) === REVIEW_TEAM_CIRCLE,
				),
		)
		.flatMap((person) => {
			const avatarSrc = getPersonAvatarSrc(person);

			// Initials say little at this size, so only people with a photo are shown
			return avatarSrc ? [{ name: getPersonDisplayName(person), avatarSrc }] : [];
		})
		.slice(0, MAX_REVIEW_TEAM_AVATARS);

	return (
		<BlockWrapper {...storyblokEditable(blok)}>
			<div className="mx-auto max-w-220 space-y-8">
				{!issuesResult.success ? <OpenSourceUnavailableMessage message={t('error.unavailable')} /> : null}
				<IssuesList
					{...issuesData}
					reviewTeam={{
						href: createWebsiteCirclePath(REVIEW_TEAM_CIRCLE, lang, currency),
						people: reviewTeamPeople,
					}}
				/>
			</div>
		</BlockWrapper>
	);
};
