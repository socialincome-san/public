import { StoryblokAssetThumbnail } from '@/components/storyblok/storyblok-asset-thumbnail';
import type { ReferenceArticle, ReferencesGroup } from '@/generated/storyblok/types/109655/storyblok-components';
import type { StoryblokAsset } from '@/generated/storyblok/types/storyblok';
import type { WebsiteCurrency, WebsiteLanguage } from '@/lib/i18n/utils';
import { formatStoryblokDate, resolveStoryblokLink } from '@/lib/storyblok/storyblok-utils';
import { isSafeHref } from '@/lib/utils/string-utils';
import { ShowMoreToggle } from '@socialincome/design-system/actions/show-more-toggle/show-more-toggle';
import { useTranslations } from 'next-intl';
import Link from 'next/link';

const defaultThumbnail: StoryblokAsset = {
	filename: '/assets/metadata/placeholder/news-outlet.svg',
	alt: 'news-outlet',
	fieldtype: 'asset',
	id: null,
	name: '',
	title: null,
	focus: null,
};

type Props = ReferencesGroup & {
	lang: WebsiteLanguage;
	currency: WebsiteCurrency;
};

const getThumbnail = (reference: ReferenceArticle): StoryblokAsset =>
	reference.thumbnail?.filename ? reference.thumbnail : defaultThumbnail;

const getReferenceLink = (reference: ReferenceArticle, lang: WebsiteLanguage, currency: WebsiteCurrency) => {
	const linkHref = resolveStoryblokLink(reference.link, lang, currency);
	// Older articles have their link in the plain text field `url`
	const href = linkHref === '#' ? reference.url?.trim() : linkHref;
	if (!href || !isSafeHref(href)) {
		return null;
	}

	return href.startsWith('/') ? { href } : { href, target: '_blank', rel: 'noopener noreferrer' };
};

export const ReferencesGroupBlock = ({ references, context, lang, currency }: Props) => {
	const t = useTranslations('website-journal');
	const items = references ?? [];
	const showThumbnails = items.some((item) => Boolean(item.thumbnail?.filename));
	const cardLink = items.length === 1 ? getReferenceLink(items[0], lang, currency) : null;

	const renderTitle = (reference: ReferenceArticle) => {
		if (cardLink) {
			return <span className="underline-offset-4 group-hover:underline">{reference.title}</span>;
		}
		const link = getReferenceLink(reference, lang, currency);

		return link ? (
			<Link {...link} className="text-primary font-medium underline-offset-4 hover:underline">
				{reference.title}
			</Link>
		) : (
			<span>{reference.title}</span>
		);
	};

	const content = (
		<>
			{context ? <p className="text-foreground mb-4 text-base">{t(`reference-article.context.${context}`)}</p> : null}
			<ShowMoreToggle showMoreLabel={t('reference-article.show-more')} showLessLabel={t('reference-article.show-less')}>
				{items.map((reference, index) => (
					<div key={reference._uid}>
						{(index > 0 || Boolean(context)) && <hr className="border-border my-4 opacity-60" />}
						<div className="flex items-center gap-3 text-lg">
							{showThumbnails && <StoryblokAssetThumbnail asset={getThumbnail(reference)} />}
							<div className="flex min-w-0 flex-col gap-1">
								{renderTitle(reference)}
								<p className="text-muted-foreground">
									{reference.author && (
										<span>
											{t('reference-article.author', { author: reference.author })}
											{reference.mediaOutlet && ` (${reference.mediaOutlet})`}
										</span>
									)}
									{!reference.author && reference.mediaOutlet && <span>{reference.mediaOutlet}</span>}
									{reference.publicationDate && (
										<span>
											{reference.author || reference.mediaOutlet ? ' ' : ''}
											{t('reference-article.publication-date', {
												publicationDate: formatStoryblokDate(reference.publicationDate, lang),
											})}
										</span>
									)}
								</p>
							</div>
						</div>
					</div>
				))}
			</ShowMoreToggle>
		</>
	);

	// A single link makes the whole card clickable
	if (cardLink) {
		return (
			<Link
				{...cardLink}
				className="bg-card border-border not-prose group hover:border-primary focus-visible:ring-ring my-8 block w-full rounded-2xl border p-6 transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
			>
				{content}
			</Link>
		);
	}

	return <div className="bg-card border-border not-prose my-8 w-full rounded-2xl border p-6">{content}</div>;
};
