import {
	GITHUB_GOOD_FIRST_ISSUE_LABEL,
	GITHUB_HELP_WANTED_LABEL,
	type GithubFeaturedLabel,
	type GithubIssue,
	type GithubOpenSourceIssuesData,
} from '@/modules/github/github.types';
import {
	DocumentListEmpty,
	DocumentListGroup,
	DocumentListGroupFooter,
	DocumentListItem,
} from '@socialincome/design-system/data-display/document-list/document-list';
import { GithubIcon } from '@socialincome/design-system/icons/social-icons/social-icons';
import { ArrowUpRightIcon } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

type Props = GithubOpenSourceIssuesData & {
	reviewTeam: {
		href: string;
		people: { name: string; avatarSrc?: string }[];
	};
};

// GitHub label names keep the case they were created with
const isLabel = (name: string, label: string) => name.toLowerCase() === label;
const hasLabel = (issue: GithubIssue, label: string) => issue.labels.some((name) => isLabel(name, label));

export const IssuesList = async ({ issues, completedCounts, reviewTeam }: Props) => {
	const t = await getTranslations('website-open-source');
	const goodFirstIssues = issues.filter((issue) => hasLabel(issue, GITHUB_GOOD_FIRST_ISSUE_LABEL));
	const groups: { label: GithubFeaturedLabel; title: string; issues: GithubIssue[] }[] = [
		{ label: GITHUB_GOOD_FIRST_ISSUE_LABEL, title: t('issues.goodFirstIssues'), issues: goodFirstIssues },
		{
			label: GITHUB_HELP_WANTED_LABEL,
			title: t('issues.helpWanted'),
			// An issue with both labels is listed once, as a good first issue
			issues: issues.filter((issue) => hasLabel(issue, GITHUB_HELP_WANTED_LABEL) && !goodFirstIssues.includes(issue)),
		},
	];
	const visibleGroups = groups.filter((group) => group.issues.length > 0);

	if (visibleGroups.length === 0) {
		return <DocumentListEmpty message={t('issues.empty')} />;
	}

	return visibleGroups.map((group) => {
		const completedCount = completedCounts[group.label];

		return (
			<DocumentListGroup
				key={group.title}
				title={group.title}
				tag={group.issues[0].labels.find((name) => isLabel(name, group.label))}
				footer={
					<DocumentListGroupFooter
						// "0 issues solved" would discourage, and a failed count is unknown
						message={completedCount ? t('issues.completedCount', { count: completedCount }) : t('issues.reviewNote')}
						linkLabel={t('issues.reviewLink')}
						linkHref={reviewTeam.href}
						linkPeople={reviewTeam.people}
					/>
				}
			>
				{group.issues.map((issue) => (
					<DocumentListItem
						key={issue.id}
						title={issue.title}
						icon={<GithubIcon />}
						// The header already shows the label every issue of the group has
						tags={issue.labels.filter((name) => !isLabel(name, group.label))}
						downloads={[
							{
								label: t('issues.startCoding'),
								shortLabel: t('issues.startCodingShort'),
								href: issue.url,
								ariaLabel: t('issues.startCodingLabel', { title: issue.title }),
								icon: <ArrowUpRightIcon aria-hidden />,
							},
						]}
					/>
				))}
			</DocumentListGroup>
		);
	});
};
