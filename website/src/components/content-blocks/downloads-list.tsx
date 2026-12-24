import type { DocumentFile, Downloads } from '@/generated/storyblok/types/109655/storyblok-components';
import {
	DocumentListEmpty,
	DocumentListGroup,
	DocumentListGroupFooter,
	DocumentListItem,
} from '@socialincome/design-system/data-display/document-list/document-list';
import { getTranslations } from 'next-intl/server';
import { groupDocuments } from './downloads.utils';

export type DownloadDocument = {
	id: string;
	title: string;
	note?: string;
	category: string;
	year: number;
	thumbnailUrl?: string;
	authors: { name: string; firstName: string; avatarUrl?: string; href: string }[];
	boardApproved: boolean;
	files: { language: DocumentFile['language']; url: string }[];
};

type Props = {
	documents: DownloadDocument[];
	boardHref: string;
	singleCard: boolean;
	cardHeader: NonNullable<Downloads['cardHeader']>;
	hideFooter: boolean;
};

export const DownloadsList = async ({ documents, boardHref, singleCard, cardHeader, hideFooter }: Props) => {
	const t = await getTranslations('website-common');

	if (documents.length === 0) {
		return <DocumentListEmpty message={t('downloads.no-results')} />;
	}

	return groupDocuments(documents, singleCard).map(({ title, documents: groupedDocuments }) => {
		const approvedCount = groupedDocuments.filter((document) => document.boardApproved).length;

		return (
			<DocumentListGroup
				key={title}
				title={{ '': title, year: title, download: t('downloads.card-header'), none: undefined }[cardHeader]}
				footer={
					approvedCount > 0 && !hideFooter ? (
						<DocumentListGroupFooter
							message={t('downloads.board-approval.message', { count: approvedCount })}
							linkLabel={t('downloads.board-approval.link')}
							linkHref={boardHref}
						/>
					) : null
				}
			>
				{groupedDocuments.map((document) => (
					<DocumentListItem
						key={document.id}
						title={document.title}
						note={document.note}
						thumbnailSrc={document.thumbnailUrl}
						checkLabel={document.boardApproved ? t('downloads.board-approval.approved') : undefined}
						authors={document.authors.map((author) => ({
							name: author.name,
							firstName: author.firstName,
							avatarSrc: author.avatarUrl,
							href: author.href,
						}))}
						downloads={document.files.map((file) => {
							const language = t(`downloads.languages.${file.language}`);

							return {
								label: language,
								shortLabel: t(`downloads.languages-short.${file.language}`),
								href: file.url,
								ariaLabel: t('downloads.download-label', { title: document.title, language }),
								tooltip: language,
							};
						})}
					/>
				))}
			</DocumentListGroup>
		);
	});
};
