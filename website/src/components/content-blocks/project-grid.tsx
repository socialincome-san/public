import { blockMargins } from '@/components/content-blocks/block-margins';
import type { ProjectGrid } from '@/generated/storyblok/types/109655/storyblok-components';
import type { WebsiteLanguage } from '@/lib/i18n/utils';
import { WEBSITE_PROJECTS_ANCHOR } from '@/lib/storyblok/storyblok-paths';
import { getProjectSummariesAction } from '@/modules/circles/circle.actions';
import { ProjectCard } from '@socialincome/design-system/data-display/circle-card/circle-card';
import { CircleCardList } from '@socialincome/design-system/data-display/circle-card/circle-card-list';
import { BlockWrapper } from '@socialincome/design-system/layout/block-wrapper/block-wrapper';
import { SectionHeading } from '@socialincome/design-system/layout/section-heading/section-heading';
import { storyblokEditable } from '@storyblok/react';
import { getTranslations } from 'next-intl/server';

type Props = {
	blok: ProjectGrid;
	lang: WebsiteLanguage;
};

export const ProjectGridBlock = async ({ blok, lang }: Props) => {
	const [t, projectsResult] = await Promise.all([getTranslations('website-common'), getProjectSummariesAction(lang)]);
	if (!projectsResult.success) {
		return null;
	}

	return (
		<BlockWrapper {...blockMargins(blok)} {...storyblokEditable(blok)}>
			{/* The project discs on a person's page lead here */}
			<div id={WEBSITE_PROJECTS_ANCHOR} className="mx-auto flex max-w-6xl scroll-mt-24 flex-col gap-8">
				{blok.title || blok.lead ? (
					<div className="flex flex-col gap-3">
						{blok.title ? (
							<SectionHeading align="left" size={2}>
								{blok.title}
							</SectionHeading>
						) : null}
						{blok.lead ? <p className="text-muted-foreground max-w-3xl text-lg whitespace-pre-line">{blok.lead}</p> : null}
					</div>
				) : null}
				<CircleCardList
					items={projectsResult.data}
					getKey={(project) => project.code}
					emptyMessage={t('circles.projects-empty')}
					renderItem={(project) => (
						<ProjectCard
							title={project.label}
							memberCount={project.memberCount}
							memberLabel={t('circles.active-count', { count: project.memberCount })}
						/>
					)}
				/>
			</div>
		</BlockWrapper>
	);
};
